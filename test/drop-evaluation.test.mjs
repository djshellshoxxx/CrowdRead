import {test} from "node:test";
import assert from "node:assert/strict";
import {matchEvents,evaluateDrops} from "../tools/drop-evaluation.mjs";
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
