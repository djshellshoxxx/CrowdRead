import {test} from "node:test";
import assert from "node:assert/strict";
import {matchEvents,matchEventRanges,evaluateDrops} from "../tools/drop-evaluation.mjs";
function runRegression(assert){
 const track=(n,extra={})=>({sha256:n.toString(16).padStart(64,"0"),recordingFamily:"r"+n,artistGroups:["a"+n],genre:"DnB",rights:"synthetic",annotationRevision:"v1",split:"test",durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[5,10],annotators:["x","y"],...extra});
 const evidence=(t,points)=>({schemaVersion:2,source:{sha256:t.sha256,durationSec:t.durationSec,analysisSampleRateHz:t.analysisSampleRateHz},defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:points.map(timeSec=>({timeSec,source:"candidate"}))},drops:[{timeSec:15,source:"manual"}]});
 const manifest=tracks=>({schemaVersion:1,referenceRevision:"frozen-v1",modelCommit:"a".repeat(40),corpusKind:"synthetic",tracks});
 const a=track(1), b=track(2,{labelStatus:"no-drop",drops:[]}),c=track(3),d=track(4,{labelStatus:"unknown",drops:[],genre:"House"});
 const x=evaluateDrops(manifest([a,b,c,d]),[evidence(a,[5,5.1,10.4]),evidence(b,[3]),evidence(d,[])]);
 assert(x.overall.testTracks===4&&x.overall.scoredTracks===2&&x.overall.unknownTracks===1&&x.overall.missingEvidenceTracks===1,"denominators");
 const m=x.overall.metrics[1];assert(m.tp===2&&m.fp===2&&m.fn===0&&m.recallIncludingMissing===.5&&x.overall.noDropSpecificity===0,"duplicate, no-drop, missing");
 assert(x.overall.metrics[0].tp===1&&x.byGenre.length===2,"tolerances and subgroup");
 assert(matchEvents([.1,.4],[0,.2],.25).tp===2,"maximum cardinality");
 assert(Math.abs(matchEvents([4.9,5],[5],.25).signedErrorsSec[0])<1e-9,"minimum error");
 const empty=evaluateDrops(manifest([b]),[evidence(b,[])]);assert(empty.overall.noDropSpecificity===1&&empty.overall.metrics[0].precision===null,"undefined precision");
 const rejects=fn=>{let threw=false;try{fn();}catch{threw=true;}assert(threw,"expected rejection");};
 rejects(()=>evaluateDrops(manifest([a,track(2,{split:"train",artistGroups:["a1"]})]),[]));
 rejects(()=>evaluateDrops(manifest([a,track(2,{split:"dev",recordingFamily:"r1"})]),[]));
 rejects(()=>evaluateDrops(manifest([a]),[evidence(a,[]),evidence(a,[])]));
 rejects(()=>evaluateDrops(manifest([a]),[evidence(b,[])]));
 rejects(()=>evaluateDrops(manifest([a]),[{...evidence(a,[]),source:{...evidence(a,[]).source,durationSec:30}}]));
 rejects(()=>evaluateDrops(manifest([a]),[{...evidence(a,[]),defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:[{timeSec:5,source:"manual"}]}}]));
 rejects(()=>evaluateDrops(manifest([track(1,{annotators:["x"]})]),[]));
 let seed=314159; const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let k=0;k<300;k++){const p=Array.from({length:Math.floor(rnd()*7)},()=>Math.floor(rnd()*20)/4),r=Array.from({length:Math.floor(rnd()*7)},()=>Math.floor(rnd()*20)/4),t=.5;
   function brute(i,used){if(i===p.length)return 0;let best=brute(i+1,used);for(let j=0;j<r.length;j++)if(!(used&(1<<j))&&Math.abs(p[i]-r[j])<=t)best=Math.max(best,1+brute(i+1,used|(1<<j)));return best;}
   const got=matchEvents(p,r,t);assert(got.tp===brute(0,0)&&got.tp+got.fp===p.length&&got.tp+got.fn===r.length,"random optimal matching");
 }
}
test("held-out drop evaluation, provenance, coverage and 300 optimal-matching cases",()=>runRegression((ok,msg)=>assert.ok(ok,msg)));

test("adjudicated onset ranges preserve strict point metrics and one-to-one matching",()=>{
  const t={sha256:"b".repeat(64),recordingFamily:"r",artistGroups:["a"],genre:"DnB",rights:"synthetic",annotationRevision:"v1",split:"test",durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[10,5],dropOnsetRanges:[null,{startSec:4,endSec:6}],annotators:["x","y"]};
  const manifest={schemaVersion:1,referenceRevision:"v1",modelCommit:"a".repeat(40),corpusKind:"synthetic",tracks:[t]};
  const evidence={schemaVersion:2,source:{sha256:t.sha256,durationSec:20,analysisSampleRateHz:22050},defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:[4.1,5.8,10].map(timeSec=>({timeSec,source:"candidate"}))}};
  const out=evaluateDrops(manifest,[evidence]).overall;
  assert.ok(out.metrics[0].tp===1 && out.intervalMetrics[0].tp===2 && out.intervalMetrics[0].fp===1 && out.intervalMetrics[0].fn===0);
  assert.ok(out.intervalMetrics[0].meanAbsoluteErrorSec===0 && out.rangeReferenceEvents===1 && out.scoredRangeReferenceEvents===1 && out.rangeReferenceTracks===1);
  const missing=evaluateDrops(manifest,[]).overall;
  assert.ok(missing.rangeReferenceEvents===1 && missing.scoredRangeReferenceEvents===0 && missing.intervalMetrics[0].recallIncludingMissing===0);
  const legacy=evaluateDrops({...manifest,tracks:[{...t,dropOnsetRanges:undefined}]},[evidence]).overall;
  assert.ok(legacy.intervalMetrics===null && legacy.rangeReferenceEvents===0 && legacy.metrics[0].tp===1);
  for(const ranges of [null,[],[null,{startSec:6,endSec:7}],[null,{startSec:-1,endSec:6}],[null,{startSec:4,endSec:20}],[{startSec:5,endSec:11},{startSec:4,endSec:6}],[null,{startSec:5,endSec:5}],[null,{startSec:4,endSec:10}],[null,{startSec:"4",endSec:6}]]){
    let rejected=false;try{evaluateDrops({...manifest,tracks:[{...t,dropOnsetRanges:ranges}]},[evidence]);}catch{rejected=true;}
    assert.ok(rejected,"invalid range must be rejected");
  }
  const exact=matchEventRanges([3.75,6.25],[[4,6]],.25);
  assert.ok(exact.tp===1 && exact.fp===1 && exact.fn===0 && Math.abs(exact.signedErrorsSec[0])===.25);
});
test("interval matching agrees with exhaustive cardinality and distance oracle",()=>{
  let seed=88217; const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let k=0;k<300;k++){
    const ranges=[];let cursor=0;
    for(let j=0,n=Math.floor(rnd()*6);j<n;j++){const lo=cursor+Math.floor(rnd()*4)/4,hi=lo+Math.floor(rnd()*5)/4;ranges.push([lo,hi]);cursor=hi+.25;}
    const p=Array.from({length:Math.floor(rnd()*7)},()=>Math.floor(rnd()*36)/4),tol=Math.floor(rnd()*5)/4;
    const distance=(v,[lo,hi])=>v<lo?lo-v:v>hi?v-hi:0;
    function brute(i,used){if(i===p.length)return [0,0];let best=brute(i+1,used);
      for(let j=0;j<ranges.length;j++)if(!(used&(1<<j))&&distance(p[i],ranges[j])<=tol){const z=brute(i+1,used|(1<<j)),c=z[0]+1,e=z[1]+distance(p[i],ranges[j]);if(c>best[0]||(c===best[0]&&e<best[1]))best=[c,e];}return best;}
    const got=matchEventRanges(p,ranges,tol),expected=brute(0,0);
    assert.ok(got.tp===expected[0] && Math.abs(got.signedErrorsSec.reduce((s,x)=>s+Math.abs(x),0)-expected[1])<1e-9 && got.tp+got.fp===p.length && got.tp+got.fn===ranges.length,"interval oracle "+k);
  }
});

test("independent musical grids score variable tempo, meter and explicit missingness",()=>{
  const make=(id,extra={})=>({sha256:id.repeat(64),recordingFamily:id,artistGroups:[id],genre:"DnB",rights:"synthetic",annotationRevision:"v1",split:"test",durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[5],annotators:["a","b"],...extra});
  const grid={kind:"independent-adjudicated",beatsPerBar:3,anchors:[{timeSec:0,beat:0},{timeSec:5,beat:10},{timeSec:20,beat:70}]};
  const a=make("a",{referenceBeatGrid:grid}), b=make("b",{referenceBeatGrid:grid}), c=make("c"), d=make("d",{referenceBeatGrid:grid,labelStatus:"no-drop",drops:[]}), e=make("e",{referenceBeatGrid:grid,labelStatus:"unknown",drops:[]});
  const manifest={schemaVersion:1,referenceRevision:"v1",modelCommit:"a".repeat(40),corpusKind:"synthetic",tracks:[a,b,c,d,e]};
  const evidence=(t,points)=>({schemaVersion:2,source:{sha256:t.sha256,durationSec:20,analysisSampleRateHz:22050},defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:points.map(timeSec=>({timeSec,source:"candidate"}))}});
  const out=evaluateDrops(manifest,[evidence(a,[5.25,5.5]),evidence(c,[5]),evidence(d,[4]),evidence(e,[1])]).overall;
  const m=out.musicalTiming;
  assert.ok(m.eligibleTracks===3 && m.scoredTracks===2 && m.missingEvidenceTracks===1 && m.excludedKnownTracks===1 && m.referenceEvents===2 && m.coverage===2/3);
  assert.ok(m.metrics[0].tp===0 && m.metrics[1].tp===1 && m.metrics[1].fp===2 && m.metrics[1].recallIncludingMissing===.5);
  assert.ok(m.metrics[1].signedErrors[0]===1 && m.metrics[2].unit==="bar" && m.metrics[2].tp===1);
  assert.ok(out.metrics[0].tp===2 && m.noDropSpecificity===0);
  assert.ok(evaluateDrops({...manifest,tracks:[c]},[evidence(c,[5])]).overall.musicalTiming.metrics===null);
  const slower=make("f",{drops:[2.5],referenceBeatGrid:grid});
  const slow=evaluateDrops({...manifest,tracks:[slower]},[evidence(slower,[2.75])]).overall.musicalTiming;
  assert.ok(slow.metrics[0].tp===1 && slow.metrics[0].signedErrors[0]===.5);
  for(const invalid of [null,{...grid,kind:"automatic"},{...grid,beatsPerBar:0},{...grid,beatsPerBar:3.5},{...grid,anchors:[]},{...grid,anchors:[{timeSec:1,beat:0},{timeSec:20,beat:40}]},{...grid,anchors:[{timeSec:0,beat:0},{timeSec:20,beat:0}]},{...grid,anchors:[{timeSec:0,beat:0},{timeSec:5,beat:10},{timeSec:4,beat:12},{timeSec:20,beat:70}]},{...grid,anchors:[{timeSec:0,beat:0},{timeSec:20,beat:1e12}]}]){
    let rejected=false;try{evaluateDrops({...manifest,tracks:[{...a,referenceBeatGrid:invalid}]},[]);}catch{rejected=true;}
    assert.ok(rejected,"invalid grid must fail closed");
  }
});

test("cluster bootstrap connects recording families and collaborating artists, retains missing evidence and abstains on sparse or degenerate data",()=>{
  const make=(i,extra={})=>({sha256:i.toString(16).padStart(64,"0"),recordingFamily:"r"+i,artistGroups:["a"+i],genre:"DnB",rights:"synthetic",annotationRevision:"v1",split:"test",durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[5],annotators:["x","y"],...extra});
  const tracks=Array.from({length:16},(_,i)=>make(i+1));
  tracks[1].recordingFamily=tracks[0].recordingFamily;
  tracks[2].artistGroups=["a2","a3"];
  tracks[3].artistGroups=["a3","a4"];
  tracks[3].labelStatus="unknown"; tracks[3].drops=[];
  tracks[4].artistGroups=["a4","a5"];
  const manifest={schemaVersion:1,referenceRevision:"v1",modelCommit:"a".repeat(40),corpusKind:"synthetic",tracks};
  const ev=(t,points)=>({schemaVersion:2,source:{sha256:t.sha256,durationSec:20,analysisSampleRateHz:22050},defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:points.map(timeSec=>({timeSec,source:"candidate"}))}});
  const evidence=tracks.slice(0,15).filter(t=>t.labelStatus!=="unknown").map((t,i)=>ev(t,i%2?[5]:[9]));
  const result=evaluateDrops(manifest,evidence);
  const u=result.uncertainty;
  assert.equal(u.clusters,12); assert.equal(u.knownTracks,15); assert.equal(u.resamples,1000);
  assert.equal(u.metrics.recallIncludingMissing.estimate,result.overall.metrics[2].recallIncludingMissing);
  assert.equal(u.metrics.coverage.estimate,14/15);
  assert.ok(u.metrics.recall.lower>=0 && u.metrics.recall.upper<=1 && u.metrics.recall.lower<u.metrics.recall.upper);
  assert.deepEqual(u,evaluateDrops({...manifest,tracks:[...tracks].reverse()},[...evidence].reverse()).uncertainty);
  assert.equal(u.metrics.noDropSpecificity.status,"undefined");
  const sparse=evaluateDrops({...manifest,tracks:tracks.slice(0,5)},evidence.slice(0,4)).uncertainty;
  assert.equal(sparse.clusters,1); assert.equal(sparse.metrics.recall.status,"insufficient-clusters"); assert.equal(sparse.metrics.recall.lower,null);
  const perfect=evaluateDrops(manifest,tracks.filter(t=>t.labelStatus!=="unknown").map(t=>ev(t,[5]))).uncertainty;
  assert.equal(perfect.metrics.recall.estimate,1); assert.equal(perfect.metrics.recall.status,"degenerate"); assert.equal(perfect.metrics.recall.lower,null);
});

test("build revision is required for real evidence and explicitly accounted for in synthetic evidence",()=>{
  const modelCommit="a".repeat(40), t={sha256:"b".repeat(64),recordingFamily:"r",artistGroups:["a"],genre:"DnB",rights:"synthetic fixture",annotationRevision:"v1",split:"test",durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[5],annotators:["x","y"]};
  const m={schemaVersion:1,referenceRevision:"v1",modelCommit,corpusKind:"synthetic",tracks:[t]};
  const e={schemaVersion:2,source:{sha256:t.sha256,durationSec:20,analysisSampleRateHz:22050},defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:[{timeSec:5,source:"candidate"}]}};
  assert.deepEqual(evaluateDrops(m,[e]).buildProvenance,{matchingExports:0,unpinnedSyntheticExports:1});
  assert.deepEqual(evaluateDrops(m,[{...e,buildRevision:null}]).buildProvenance,{matchingExports:0,unpinnedSyntheticExports:1});
  assert.deepEqual(evaluateDrops(m,[{...e,buildRevision:modelCommit}]).buildProvenance,{matchingExports:1,unpinnedSyntheticExports:0});
  const real={...m,corpusKind:"real-audio"}; // Contract fixture only, not real audio.
  for(const buildRevision of [undefined,null,"c".repeat(40),"invalid",42,["a".repeat(40)]])assert.throws(()=>evaluateDrops(real,[{...e,buildRevision}]),/build revision/i);
  assert.throws(()=>evaluateDrops(m,[{...e,buildRevision:"c".repeat(40)}]),/build revision/i);
  assert.equal(evaluateDrops(real,[{...e,buildRevision:modelCommit}]).overall.metrics[0].tp,1);
  assert.deepEqual(evaluateDrops(real,[]).buildProvenance,{matchingExports:0,unpinnedSyntheticExports:0});
});
