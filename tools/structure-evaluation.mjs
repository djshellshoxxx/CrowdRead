import {matchEvents, referenceGrid} from "./drop-evaluation.mjs";
const labels=["intro","ambient-intro","build","breakdown","drop","groove","cooldown","bridge","outro","ambient-outro","unknown","ambiguous"];
function partition(segments,duration,prediction){
  if(!Array.isArray(segments)||!segments.length||segments.length>1024)throw Error("Invalid structure partition size");
  let end=0;
  for(const s of segments){
    if(!s||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start!==end||s.end<=s.start||s.end>duration||!labels.includes(s.label)||(prediction&&s.source!=="candidate"))throw Error("Invalid structure partition");
    end=s.end;
  }
  if(end!==duration)throw Error("Structure partition must cover source");
  return segments;
}
export function evaluateStructure(manifest,exports,matcher=matchEvents){
  // Caller must first run evaluateDrops on the same inputs (identity, split and revision validation).
  const refs=new Map(), evidence=new Map(), uncertain=x=>x==="unknown"||x==="ambiguous";
  const ratio=(a,b)=>b?a/b:null;
  for(const t of manifest.tracks){
    const r=t.referenceStructure;if(r===undefined)continue;
    const validId=x=>typeof x==="string"&&x.trim().length>0&&x.length<=512;
    if(!r||!validId(r.revision)||!Array.isArray(r.annotators)||!r.annotators.every(validId)||new Set(r.annotators).size!==r.annotators.length||r.annotators.length<(t.split==="test"?2:1))throw Error("Invalid independent structure reference");
    refs.set(t.sha256,partition(r.segments,t.durationSec,false));
  }
  if(!refs.size)return null;
  for(const e of exports){
    if(!refs.has(e.source.sha256)||e.defaultBaseline.segments===undefined)continue;
    evidence.set(e.source.sha256,partition(e.defaultBaseline.segments,e.source.durationSec,true));
  }
  const test=manifest.tracks.filter(t=>t.split==="test"), eligible=test.filter(t=>refs.has(t.sha256));
  const scored=eligible.filter(t=>evidence.has(t.sha256));
  const matrix=new Map(), counts=[0,0,0,0]; // reference known seconds, scored known seconds, predicted known seconds, correctly labeled seconds
  let uncertainReferenceSeconds=0, workload=0;
  const boundaryEligible=eligible.filter(t=>refs.get(t.sha256).every(s=>!uncertain(s.label)));
  const boundaryScored=boundaryEligible.filter(t=>evidence.has(t.sha256));
  const boundaries=(s,d)=>s.slice(1).map(x=>x.start).filter(x=>x<d);
  const knownDuration=t=>refs.get(t.sha256).reduce((n,s)=>n+(uncertain(s.label)?0:s.end-s.start),0);
  for(const t of eligible){counts[0]+=knownDuration(t);uncertainReferenceSeconds+=t.durationSec-knownDuration(t);}
  for(const t of scored){
    const r=refs.get(t.sha256),p=evidence.get(t.sha256);
    counts[1]+=knownDuration(t);
    // Sweep exact overlap durations, with no resampling or arbitrary frame count.
    let j=0;
    for(const s of r){
      if(uncertain(s.label))continue;
      let pos=s.start;
      while(pos<s.end){
        while(j<p.length&&p[j].end<=pos)j++;
        const q=p[j],stop=q?Math.min(s.end,q.end):s.end,dt=stop-pos;
        const predicted=q&&q.start<=pos?q.label:"unknown";
        if(dt<=0)throw Error("Invalid structure overlap");
        const key=s.label+"|"+predicted;matrix.set(key,(matrix.get(key)??0)+dt);
        if(!uncertain(predicted))counts[2]+=dt;
        if(s.label===predicted)counts[3]+=dt;
        pos=stop;
      }
    }
  }
  const confusion=[...matrix].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,seconds])=>{const [reference,prediction]=key.split("|");return {reference,prediction,seconds};});
  const byLabel=labels.filter(l=>!uncertain(l)).map(label=>{
    const referenceSeconds=confusion.filter(x=>x.reference===label).reduce((s,x)=>s+x.seconds,0);
    const predictedSeconds=confusion.filter(x=>x.prediction===label).reduce((s,x)=>s+x.seconds,0);
    const truePositiveSeconds=matrix.get(label+"|"+label)??0;
    return {label,referenceSeconds,predictedSeconds,truePositiveSeconds,precision:ratio(truePositiveSeconds,predictedSeconds),recall:ratio(truePositiveSeconds,referenceSeconds),f1:ratio(2*truePositiveSeconds,referenceSeconds+predictedSeconds)};
  }).filter(x=>x.f1!==null);
  const referenceEvents=boundaryEligible.reduce((n,t)=>n+boundaries(refs.get(t.sha256),t.durationSec).length,0);
  const pairs=boundaryScored.map(t=>{
    const p=boundaries(evidence.get(t.sha256),t.durationSec),r=boundaries(refs.get(t.sha256),t.durationSec);
    workload+=(p.length+1)*(r.length+1);
    if(workload>10000000)throw Error("Structure boundary matching exceeds work budget");
    return {p,r};
  });
  const metrics=[.25,.5,1,2].map(toleranceSec=>{
    let tp=0,fp=0,fn=0;const absoluteErrors=[];
    for(const {p,r} of pairs){const z=matcher(p,r,toleranceSec);tp+=z.tp;fp+=z.fp;fn+=z.fn;absoluteErrors.push(...z.signedErrorsSec.map(Math.abs));}
    absoluteErrors.sort((a,b)=>a-b);const n=absoluteErrors.length;
    return {toleranceSec,tp,fp,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),f1:ratio(2*tp,2*tp+fp+fn),recallIncludingMissing:ratio(tp,referenceEvents),medianAbsoluteErrorSec:n?(absoluteErrors[(n-1)>>1]+absoluteErrors[n>>1])/2:null};
  });
  // Use the independently adjudicated grid, never the candidate's estimated BPM.
  const grids=new Map(boundaryEligible.map(t=>[t.sha256,referenceGrid(t)]));
  const musicalEligible=boundaryEligible.filter(t=>grids.get(t.sha256));
  const musicalScored=musicalEligible.filter(t=>evidence.has(t.sha256));
  const musicalRefs=musicalEligible.reduce((n,t)=>n+boundaries(refs.get(t.sha256),t.durationSec).length,0);
  const musicalPairs=musicalScored.map(t=>{
    const g=grids.get(t.sha256);
    return {p:boundaries(evidence.get(t.sha256),t.durationSec).map(g.toBeat),r:boundaries(refs.get(t.sha256),t.durationSec).map(g.toBeat),meter:g.beatsPerBar};
  });
  const musicalMetrics=musicalEligible.length?[[.5,"beat"],[1,"beat"],[1,"bar"]].map(([tolerance,unit])=>{
    let tp=0,fp=0,fn=0;const errors=[];
    for(const {p,r,meter} of musicalPairs){
      const scale=unit==="bar"?meter:1,z=matcher(p,r,tolerance*scale+1e-9);
      tp+=z.tp;fp+=z.fp;fn+=z.fn;errors.push(...z.signedErrorsSec.map(x=>Math.abs(x)/scale));
    }
    errors.sort((a,b)=>a-b);const n=errors.length;
    return {unit,tolerance,tp,fp,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),f1:ratio(2*tp,2*tp+fp+fn),recallIncludingMissing:ratio(tp,musicalRefs),medianAbsoluteError:n?(errors[(n-1)>>1]+errors[n>>1])/2:null};
  }):null;
  const musical={eligibleTracks:musicalEligible.length,excludedMissingGridTracks:boundaryEligible.length-musicalEligible.length,scoredTracks:musicalScored.length,missingEvidenceTracks:musicalEligible.length-musicalScored.length,referenceEvents:musicalRefs,metrics:musicalMetrics};
  return {schemaVersion:1,testTracks:test.length,referenceTracks:eligible.length,missingReferenceTracks:test.length-eligible.length,scoredTracks:scored.length,missingEvidenceTracks:eligible.length-scored.length,referenceKnownSeconds:counts[0],referenceUncertainSeconds:uncertainReferenceSeconds,scoredKnownSeconds:counts[1],predictedKnownSeconds:counts[2],correctSeconds:counts[3],coverage:ratio(counts[1],counts[0]),predictionCoverage:ratio(counts[2],counts[1]),accuracy:ratio(counts[3],counts[1]),accuracyIncludingMissing:ratio(counts[3],counts[0]),macroF1:ratio(byLabel.reduce((s,x)=>s+x.f1,0),byLabel.length),byLabel,confusion,boundaries:{eligibleTracks:boundaryEligible.length,excludedUncertainTracks:eligible.length-boundaryEligible.length,scoredTracks:boundaryScored.length,missingEvidenceTracks:boundaryEligible.length-boundaryScored.length,referenceEvents,metrics,musical},limitations:["Exact time-weighted labels; no alias mapping, unknown/ambiguous reference spans excluded, unknown predictions count as abstention and errors on known reference time. Boundary metrics exclude tracks with uncertain reference spans; endpoints excluded. Metrics conditional on evidence unless explicitly including missing. Musical boundaries use independent fixed-meter beat maps only; missing grids excluded. No independent audio or annotator agreement established."]};
}
