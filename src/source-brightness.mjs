// Descriptive pre-treatment source high-band power on a mapped set timeline.
// Not rendered mix energy, psychoacoustic sharpness, fatigue or hearing risk.
export const BRIGHTNESS_VERSION="source-high-band-duration-v1";
const db=p=>p>0?10*Math.log10(p):null;
const windows=[10,60,300,900];
export function sourceBrightness(plan,{referenceId,thresholdDb=3,minSeconds=10}={}){
 if(!Number.isFinite(thresholdDb)||thresholdDb<0||thresholdDb>30||!Number.isFinite(minSeconds)||minSeconds<1||minSeconds>900)throw new RangeError("Invalid brightness settings");
 const base={version:BRIGHTNESS_VERSION,kind:"pre-treatment-source-only",referenceId:referenceId??null,thresholdDb,minSeconds,duration:plan.duration};
 const ref=plan.spans.find(s=>s.id===referenceId);
 if(!ref?.bandFrames||!Number.isFinite(ref.bandUpperHz))return {...base,status:"reference-unavailable"};
 let total=0,known=0;
 for(const f of ref.bandFrames){const dt=f.end-f.start;if(f.powers){total+=f.powers[2]*dt;known+=dt;}}
 const refCoverage=Math.min(1,known/(ref.end-ref.start));
 const reference={id:ref.id,upperHz:ref.bandUpperHz,coverage:refCoverage,dbfs:db(known?total/known:0)};
 // Do not extrapolate a partial reference or invent a logarithmic zero baseline.
 if(refCoverage<1-1e-8||reference.dbfs===null)return {...base,reference,status:"reference-unavailable"};
 const threshold=reference.dbfs+thresholdDb;
 const events=[];
 for(const s of plan.spans){
  const comparable=s.bandFrames&&s.bandUpperHz===ref.bandUpperHz;
  // Explicit unknown coverage for legacy or unequal-bandwidth sources.
  const frames=comparable?s.bandFrames:[{start:s.start,end:s.end,powers:null}];
  for(const f of frames){
   events.push({t:f.start,id:s.id,start:true,p:f.powers?f.powers[2]:null},{t:f.end,id:s.id,start:false});
  }
 }
 events.sort((a,b)=>a.t-b.t||Number(a.start)-Number(b.start));
 const active=new Map(),intervals=[],spans=[];let cursor=0,above=0,knownTime=0,run=null,longest=0;
 const finish=()=>{if(run){const duration=run.end-run.start;longest=Math.max(longest,duration);if(duration>=minSeconds-1e-8)spans.push({...run,duration,contributors:[...run.contributors]});run=null;}};
 function interval(end){
  const dt=end-cursor;if(dt<=0)return;
  const valid=active.size>0&&[...active.values()].every(p=>p!==null);
  const brightIds=valid?[...active].filter(([,p])=>p>0&&db(p)>=threshold).map(([id])=>id):[];
  const isBright=brightIds.length>0;
  intervals.push({start:cursor,end,known:valid,above:isBright});
  if(valid)knownTime+=dt;
  if(isBright){
   above+=dt;const peakDeltaDb=Math.max(...brightIds.map(id=>db(active.get(id))-reference.dbfs));
   if(!run)run={start:cursor,end,peakDeltaDb,contributors:new Set(brightIds)};
   else{run.end=end;run.peakDeltaDb=Math.max(run.peakDeltaDb,peakDeltaDb);for(const id of brightIds)run.contributors.add(id);}
  }else finish();
  cursor=end;
 }
 for(let i=0;i<events.length;){
  const t=events[i].t;interval(t);
  while(i<events.length&&events[i].t===t){const e=events[i++];if(e.start)active.set(e.id,e.p);else active.delete(e.id);}
 }
 interval(plan.duration);finish();
 const rolling=windows.map(seconds=>{
  const start=Math.max(0,plan.duration-seconds);let knownSeconds=0,aboveSeconds=0;
  for(const f of intervals){const dt=Math.max(0,f.end-Math.max(start,f.start));if(f.known)knownSeconds+=dt;if(f.above)aboveSeconds+=dt;}
  return {windowSeconds:seconds,observedSeconds:plan.duration-start,knownSeconds,aboveSeconds};
 });
 return {...base,status:"ok",reference,knownSeconds:Math.min(plan.duration,knownTime),aboveSeconds:above,longestSeconds:longest,spans,rolling};
}
