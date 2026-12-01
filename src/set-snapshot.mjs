// CR-009: anonymous timing-only snapshot; never a playable project.
export const SNAPSHOT_MAX_BYTES=32768;
const KIND="crowdread-anonymous-set-snapshot";
const fail=()=>{throw new RangeError("Invalid or unsupported anonymous set snapshot");};
const exact=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const near=(a,b)=>Math.abs(a-b)<=1e-7;
const finite=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
function validate(v){
 if(!exact(v,["schemaVersion","kind","occurrences","durationSec","overlapSec"])||v.schemaVersion!==1||v.kind!==KIND||!Array.isArray(v.occurrences)||v.occurrences.length<1||v.occurrences.length>50||!finite(v.durationSec,0,7200)||!finite(v.overlapSec,0,7200))fail();
 let end=0,total=0,maxAlias=0,olderEnd=0,previousStart=0;
 for(const [i,o] of v.occurrences.entries()){
  if(!exact(o,["track","cueIn","cueOut","rate","overlap","start","end"])||!Number.isInteger(o.track)||o.track<1||o.track>maxAlias+1||!finite(o.cueIn,0,1200)||!finite(o.cueOut,0,1200)||o.cueOut<=o.cueIn||!finite(o.rate,.5,2)||!finite(o.overlap,0,180)||!finite(o.start,0,7200)||!finite(o.end,0,7200))fail();
  const played=(o.cueOut-o.cueIn)/o.rate,start=end-o.overlap,next=start+played;
  if((i===0&&o.overlap!==0)||(i>0&&o.overlap>=end-previousStart)||o.overlap>=played||start<olderEnd-1e-7||!near(o.start,start)||!near(o.end,next)||o.end<=o.start)fail();
  maxAlias=Math.max(maxAlias,o.track);olderEnd=end;previousStart=start;end=next;total+=o.overlap;
 }
 if(!near(v.durationSec,end)||!near(v.overlapSec,total))fail();
 return v;
}
export function encodeSetSnapshot(plan){
 if(!plan||!Array.isArray(plan.spans)||plan.spans.length<1||plan.spans.length>50)fail();
 const aliases=new Map();
 const occurrences=plan.spans.map(s=>{
  if(!s||typeof s.assetId!=="string"||!s.assetId)fail();
  if(!aliases.has(s.assetId))aliases.set(s.assetId,aliases.size+1);
  return {track:aliases.get(s.assetId),cueIn:s.cueIn,cueOut:s.cueOut,rate:s.rate,overlap:s.overlap,start:s.start,end:s.end};
 });
 return JSON.stringify(validate({schemaVersion:1,kind:KIND,occurrences,durationSec:plan.duration,overlapSec:plan.overlapSec}),null,2);
}
export function decodeSetSnapshot(text){
 if(typeof text!=="string"||text.length>SNAPSHOT_MAX_BYTES||new TextEncoder().encode(text).length>SNAPSHOT_MAX_BYTES)fail();
 let v;try{v=JSON.parse(text);}catch{fail();}
 return validate(v);
}
