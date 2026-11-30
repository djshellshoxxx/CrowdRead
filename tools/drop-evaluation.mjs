// Local-only held-out drop evaluation. No audio or network access.
function matchEvents(predicted, reference, tolerance) {
  return matchEventRanges(predicted,reference.map(t=>[t,t]),tolerance);
}
// Ordered, disjoint reference ranges; signed error is distance to the nearest accepted boundary.
function matchEventRanges(predicted, reference, tolerance) {
  const p=[...predicted].sort((a,b)=>a-b), r=[...reference].sort((a,b)=>a[0]-b[0]);
  const signedDistance=(v,[lo,hi])=>v<lo?v-lo:v>hi?v-hi:0;
  const n=p.length,m=r.length,w=m+1, counts=new Uint16Array((n+1)*w), costs=new Float64Array((n+1)*w), steps=new Uint8Array((n+1)*w);
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const k=i*w+j, up=k-w,left=k-1,diag=up-1;
    let count=counts[up],cost=costs[up],step=1;
    const better=(c,e)=>c>count||(c===count&&e<cost);
    if(better(counts[left],costs[left])){count=counts[left];cost=costs[left];step=2;}
    const error=Math.abs(signedDistance(p[i-1],r[j-1]));
    if(error<=tolerance&&better(counts[diag]+1,costs[diag]+error)){count=counts[diag]+1;cost=costs[diag]+error;step=3;}
    counts[k]=count;costs[k]=cost;steps[k]=step;
  }
  const errors=[];let i=n,j=m;
  while(i&&j){const s=steps[i*w+j];if(s===3){errors.push(signedDistance(p[i-1],r[j-1]));i--;j--;}else if(s===1)i--;else j--;}
  return {tp:errors.length,fp:n-errors.length,fn:m-errors.length,signedErrorsSec:errors.reverse()};
}
function acceptedRanges(t) {
  const ranges=t.dropOnsetRanges;
  if(ranges===undefined)return t.drops.map(p=>[p,p]);
  if(!Array.isArray(ranges)||ranges.length!==t.drops.length)throw Error("Invalid reference onset ranges");
  const result=t.drops.map((p,i)=>{
    const x=ranges[i];
    if(x===null)return [p,p];
    if(!x||!Number.isFinite(x.startSec)||!Number.isFinite(x.endSec)||x.startSec<0||x.endSec>=t.durationSec||x.startSec>=x.endSec||x.startSec>p||x.endSec<p)throw Error("Invalid reference onset range");
    return [x.startSec,x.endSec];
  }).sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<result.length;i++)if(result[i-1][1]>=result[i][0])throw Error("Overlapping reference onset ranges");
  return result;
}
// Independent beat-coordinate map, covering the full source including fractional endpoint beats.
function referenceGrid(t) {
  const g=t.referenceBeatGrid;
  if(g===undefined)return null;
  if(!g||g.kind!=="independent-adjudicated"||!Number.isInteger(g.beatsPerBar)||g.beatsPerBar<1||g.beatsPerBar>32||!Array.isArray(g.anchors)||g.anchors.length<2||g.anchors.length>10000)throw Error("Invalid reference beat grid");
  const a=g.anchors;
  for(let i=0;i<a.length;i++){
    const x=a[i];
    if(!x||!Number.isFinite(x.timeSec)||!Number.isFinite(x.beat)||Math.abs(x.beat)>1e7||x.timeSec<0||x.timeSec>t.durationSec)throw Error("Invalid reference beat anchor");
    if(i){
      const ds=x.timeSec-a[i-1].timeSec, db=x.beat-a[i-1].beat;
      if(ds<=0||db<=0||ds/db<.1||ds/db>4)throw Error("Invalid reference beat progression");
    }
  }
  if(a[0].timeSec!==0||a[a.length-1].timeSec!==t.durationSec)throw Error("Reference beat grid must cover full source");
  return {beatsPerBar:g.beatsPerBar,toBeat(time){
    let lo=0,hi=a.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(a[mid].timeSec<=time)lo=mid;else hi=mid;}
    const x=a[lo],y=a[hi];
    return x.beat+(time-x.timeSec)/(y.timeSec-x.timeSec)*(y.beat-x.beat)-a[0].beat;
  }};
}

// Resample connected recording/artist components, never individual events or tracks.
// Unknown rows can connect known rows; only known rows contribute denominators.
function clusterUncertainty(test,evidence) {
  const rows=[...test].sort((a,b)=>a.sha256<b.sha256?-1:a.sha256>b.sha256?1:0);
  const parent=rows.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const families=new Map(),artists=new Map();
  for(let i=0;i<rows.length;i++)for(const [map,keys] of [[families,[rows[i].recordingFamily]],[artists,rows[i].artistGroups]])for(const key of keys){
    if(map.has(key)){const a=root(i),b=root(map.get(key));if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);}
    else map.set(key,i);
  }
  const counts=new Map();let knownTracks=0;
  for(let i=0;i<rows.length;i++){
    const t=rows[i];if(t.labelStatus==="unknown")continue;knownTracks++;
    const k=root(i),v=counts.get(k)??Array(8).fill(0);counts.set(k,v);
    v[0]++;v[1]+=t.drops.length;
    if(!evidence.has(t.sha256))continue;
    const p=evidence.get(t.sha256),z=matchEvents(p,t.drops,1);
    v[2]++;v[3]+=z.tp;v[4]+=z.fp;v[5]+=z.fn;
    if(t.labelStatus==="no-drop"){v[6]++;if(!p.length)v[7]++;}
  }
  const components=[...counts.values()],clusters=components.length,resamples=1000,minClusters=10;
  const definitions={
    coverage:v=>[v[2],v[0]],precision:v=>[v[3],v[3]+v[4]],recall:v=>[v[3],v[3]+v[5]],
    f1:v=>[2*v[3],2*v[3]+v[4]+v[5]],recallIncludingMissing:v=>[v[3],v[1]],noDropSpecificity:v=>[v[7],v[6]]
  };
  const total=Array(8).fill(0);for(const v of components)for(let j=0;j<8;j++)total[j]+=v[j];
  const metrics={},samples={};
  for(const [name,fn] of Object.entries(definitions)){
    const [n,d]=fn(total),contributingClusters=components.filter(v=>fn(v)[1]>0).length;
    metrics[name]={estimate:d?n/d:null,lower:null,upper:null,contributingClusters,validResamples:0,status:!d?"undefined":contributingClusters<minClusters?"insufficient-clusters":"pending"};
    if(metrics[name].status==="pending")samples[name]=[];
  }
  // Fixed seed; canonical row order makes receipts independent of input order.
  let seed=0x43524452;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  if(Object.keys(samples).length)for(let b=0;b<resamples;b++){
    const sum=Array(8).fill(0);
    for(let i=0;i<clusters;i++){const v=components[Math.floor(rnd()*clusters)];for(let j=0;j<8;j++)sum[j]+=v[j];}
    for(const [name,values] of Object.entries(samples)){const [n,d]=definitions[name](sum);if(d)values.push(n/d);}
  }
  for(const [name,values] of Object.entries(samples)){
    const m=metrics[name];m.validResamples=values.length;
    if(values.length<.95*resamples){m.status="insufficient-valid-resamples";continue;}
    values.sort((a,b)=>a-b);
    if(values[0]===values[values.length-1]){m.status="degenerate";continue;}
    m.lower=values[Math.floor(.025*(values.length-1))];m.upper=values[Math.ceil(.975*(values.length-1))];m.status="exploratory";
  }
  return {method:"connected-component percentile cluster bootstrap",scope:"overall strict point metrics at 1 second",confidenceLevel:.95,seed:0x43524452,resamples,minClusters,clusters,knownTracks,metrics};
}

function evaluateDrops(manifest, exports) {
  const fail=message=>{throw new Error(message);};
  const nonempty=v=>typeof v==="string"&&v.trim().length>0&&v.length<=512;
  const hash=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
  const validTimes=(a,d)=>Array.isArray(a)&&a.length<=512&&a.every(t=>typeof t==="number"&&Number.isFinite(t)&&t>=0&&t<d);
  const unique=a=>new Set(a).size===a.length;
  const tolerances=[.25,.5,1,2];
  if(manifest?.schemaVersion!==1||!nonempty(manifest.referenceRevision)||!(/^[a-f0-9]{40}$/.test(manifest.modelCommit??""))||!["synthetic","real-audio"].includes(manifest.corpusKind)||!Array.isArray(manifest.tracks)||manifest.tracks.length>10000||!manifest.tracks.length||!Array.isArray(exports)||exports.length>manifest.tracks.length)fail("Invalid manifest or evidence bundle");
  const tracks=new Map(),families=new Map(),artists=new Map(),rangesByTrack=new Map(),grids=new Map();
  for(const t of manifest.tracks){
    if(!t||!hash(t.sha256)||tracks.has(t.sha256)||!nonempty(t.recordingFamily)||!Array.isArray(t.artistGroups)||!t.artistGroups.length||!t.artistGroups.every(nonempty)||!unique(t.artistGroups)||!nonempty(t.genre)||!nonempty(t.rights)||!nonempty(t.annotationRevision)||!["train","dev","test"].includes(t.split)||!Number.isFinite(t.durationSec)||t.durationSec<=0||!Number.isInteger(t.analysisSampleRateHz)||t.analysisSampleRateHz<=0||!["drops","no-drop","unknown"].includes(t.labelStatus)||!validTimes(t.drops,t.durationSec)||!unique(t.drops)||(t.labelStatus==="drops")!==(t.drops.length>0))fail("Invalid or duplicate reference track");
    if(t.split==="test"&&t.labelStatus!=="unknown"&&(!Array.isArray(t.annotators)||t.annotators.length<2||!t.annotators.every(nonempty)||!unique(t.annotators)))fail("Test labels require two distinct annotator identifiers");
    for(const [map,keys] of [[families,[t.recordingFamily]],[artists,t.artistGroups]])for(const key of keys){if(map.has(key)&&map.get(key)!==t.split)fail("Recording/artist split leakage: "+key);map.set(key,t.split);}
    rangesByTrack.set(t.sha256,acceptedRanges(t));
    grids.set(t.sha256,referenceGrid(t));
    tracks.set(t.sha256,t);
  }
  const evidence=new Map();
  let matchingExports=0,unpinnedSyntheticExports=0;
  for(const e of exports){
    const s=e?.source,t=tracks.get(s?.sha256),b=e?.defaultBaseline;
    if(e?.schemaVersion!==2||!t||t.split!=="test"||evidence.has(t.sha256)||!Number.isFinite(s.durationSec)||Math.abs(s.durationSec-t.durationSec)>.02||s.analysisSampleRateHz!==t.analysisSampleRateHz||b?.kind!=="automatic-default-settings-no-manual-edits"||!Array.isArray(b.drops)||b.drops.length>512||!b.drops.every(d=>d?.source==="candidate")||!validTimes(b.drops.map(d=>d.timeSec),t.durationSec))fail("Invalid, duplicate or mismatched test evidence");
    const revision=e.buildRevision;
    if(revision===undefined||revision===null){
      if(manifest.corpusKind!=="synthetic")fail("Real-audio evidence requires matching build revision");
      unpinnedSyntheticExports++;
    }else{
      if(typeof revision!=="string"||!(/^[a-f0-9]{40}$/.test(revision))||revision!==manifest.modelCommit)fail("Invalid or mismatched build revision");
      matchingExports++;
    }
    evidence.set(t.sha256,b.drops.map(d=>d.timeSec));
  }
  const ratio=(a,b)=>b?a/b:null;
  function summarizeMusical(known){
    const eligible=known.filter(t=>grids.get(t.sha256)),scored=eligible.filter(t=>evidence.has(t.sha256));
    const refs=eligible.reduce((s,t)=>s+t.drops.length,0), scoredRefs=scored.reduce((s,t)=>s+t.drops.length,0);
    const negatives=scored.filter(t=>t.labelStatus==="no-drop");
    const coordinates=scored.map(t=>{
      const g=grids.get(t.sha256);
      return {p:evidence.get(t.sha256).map(g.toBeat),r:t.drops.map(g.toBeat),meter:g.beatsPerBar};
    });
    const metrics=eligible.length?[[.5,"beat"],[1,"beat"],[1,"bar"]].map(([tolerance,unit])=>{
      let tp=0,fp=0,fn=0;const signedErrors=[];
      for(const {p,r,meter} of coordinates){
        const scale=unit==="bar"?meter:1;
        const z=matchEvents(p,r,tolerance*scale+1e-9);
        tp+=z.tp;fp+=z.fp;fn+=z.fn; signedErrors.push(...z.signedErrorsSec.map(x=>x/scale));
      }
      return {unit,tolerance,tp,fp,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),f1:ratio(2*tp,2*tp+fp+fn),recallIncludingMissing:ratio(tp,refs),falsePositivesPerScoredTrack:ratio(fp,scored.length),signedErrors,meanAbsoluteError:ratio(signedErrors.reduce((s,x)=>s+Math.abs(x),0),tp),noPredictionBaseline:{tp:0,fp:0,fn:scoredRefs,recall:ratio(0,scoredRefs)}};
    }):null;
    return {eligibleTracks:eligible.length,excludedKnownTracks:known.length-eligible.length,scoredTracks:scored.length,missingEvidenceTracks:eligible.length-scored.length,coverage:ratio(scored.length,eligible.length),referenceEvents:refs,scoredReferenceEvents:scoredRefs,scoredNoDropTracks:negatives.length,noDropSpecificity:ratio(negatives.filter(t=>!evidence.get(t.sha256).length).length,negatives.length),metrics};
  }
  function summarize(list){
    const known=list.filter(t=>t.labelStatus!=="unknown"), scored=known.filter(t=>evidence.has(t.sha256)), noDrop=scored.filter(t=>t.labelStatus==="no-drop"),refs=known.reduce((s,t)=>s+t.drops.length,0),scoredRefs=scored.reduce((s,t)=>s+t.drops.length,0);
    const rangeCount=t=>t.dropOnsetRanges?.filter(x=>x!==null).length??0;
    const rangeReferenceEvents=known.reduce((s,t)=>s+rangeCount(t),0);
    const metrics=useRanges=>tolerances.map(toleranceSec=>{
      let tp=0,fp=0,fn=0;const signedErrorsSec=[];
      for(const t of scored){const z=useRanges?matchEventRanges(evidence.get(t.sha256),rangesByTrack.get(t.sha256),toleranceSec):matchEvents(evidence.get(t.sha256),t.drops,toleranceSec);tp+=z.tp;fp+=z.fp;fn+=z.fn;signedErrorsSec.push(...z.signedErrorsSec);}
      return {toleranceSec,tp,fp,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),f1:ratio(2*tp,2*tp+fp+fn),recallIncludingMissing:ratio(tp,refs),falsePositivesPerScoredTrack:ratio(fp,scored.length),signedErrorsSec,meanAbsoluteErrorSec:ratio(signedErrorsSec.reduce((s,x)=>s+Math.abs(x),0),tp),noPredictionBaseline:{tp:0,fp:0,fn:scoredRefs,recall:ratio(0,scoredRefs)}};
    });
    return {testTracks:list.length,knownTracks:known.length,unknownTracks:list.length-known.length,missingEvidenceTracks:list.filter(t=>!evidence.has(t.sha256)).length,scoredTracks:scored.length,coverage:ratio(scored.length,known.length),referenceEvents:refs,scoredReferenceEvents:scoredRefs,noDropTracks:known.filter(t=>t.labelStatus==="no-drop").length,scoredNoDropTracks:noDrop.length,noDropSpecificity:ratio(noDrop.filter(t=>!evidence.get(t.sha256).length).length,noDrop.length),metrics:metrics(false),musicalTiming:summarizeMusical(known),rangeReferenceEvents,scoredRangeReferenceEvents:scored.reduce((s,t)=>s+rangeCount(t),0),rangeReferenceTracks:known.filter(t=>rangeCount(t)>0).length,intervalMetrics:rangeReferenceEvents?metrics(true):null};
  }
  const test=manifest.tracks.filter(t=>t.split==="test");
  if(!test.length)fail("No test tracks in manifest");
  const genres=[...new Set(test.map(t=>t.genre))].sort();
  return {schemaVersion:1,corpusKind:manifest.corpusKind,referenceRevision:manifest.referenceRevision,declaredModelCommit:manifest.modelCommit,buildProvenance:{matchingExports,unpinnedSyntheticExports},method:"maximum-cardinality one-to-one point matching, minimum total absolute timing error; no manual edits",limitations:["Matching export revision is a provenance check, not cryptographic authentication; reference rights/annotator independence remain operator declarations.","Missing evidence is abstention; no-drop specificity is conditional on available evidence.","Interval metrics use preregistered accepted ranges where supplied and point fallback elsewhere; errors are signed distances to accepted ranges. Musical timing uses independent full-source beat maps with a fixed adjudicated meter, point references only; missing or ambiguous grids are excluded explicitly. Exploratory overall 1-second cluster bootstrap intervals are conditional on corpus and declared grouping; not individual predictions or crowd-response inference."],overall:summarize(test),uncertainty:clusterUncertainty(test,evidence),byGenre:genres.map(genre=>({genre,...summarize(test.filter(t=>t.genre===genre))}))};
}
export {matchEvents,matchEventRanges,evaluateDrops,referenceGrid};
