import {validateBandProfile} from "./band-profile.mjs";
function validateAsset(asset){
 const a=asset?.overview;
 if(!asset||typeof asset.name!=="string"||!a||!Number.isFinite(a.duration)||a.duration<=0||a.duration>1200||!Array.isArray(a.frames)||!a.frames.length||a.frames.length>1201)throw new RangeError("Invalid track analysis");
 const eps=1e-6;let end=0;
 for(const f of a.frames){
  if(!Number.isFinite(f.start)||!Number.isFinite(f.end)||Math.abs(f.start-end)>eps||f.end<=f.start||f.end>a.duration+eps)throw new RangeError("Invalid or gapped source frames");
  if(!(f.rmsDbfs===null||Number.isFinite(f.rmsDbfs))||!Number.isFinite(f.peak)||f.peak<0||!(f.centroidHz===null||Number.isFinite(f.centroidHz)&&f.centroidHz>=0))throw new RangeError("Invalid measured features");
  if(f.bands!==null&&(!Array.isArray(f.bands)||f.bands.length!==3||f.bands.some(x=>!Number.isFinite(x)||x<0||x>1)||Math.abs(f.bands.reduce((s,v)=>s+v,0)-1)>eps))throw new RangeError("Invalid band shares");
  end=f.end;
 }
 if(Math.abs(end-a.duration)>eps)throw new RangeError("Source frames do not cover duration");
 if(a.bandProfile!==undefined)validateBandProfile(a.bandProfile,a.duration);
 return a;
}

export function buildSetPlan(assets,items){
 if(!(assets instanceof Map)||!Array.isArray(items)||items.length>50)throw new RangeError("Expected at most 50 set occurrences");
 const spans=[],seen=new Set(),validated=new Map();let duration=0,overlapSec=0;
 for(const item of items){
  if(!item||typeof item.id!=="string"||!item.id||seen.has(item.id)||typeof item.assetId!=="string"||typeof item.locked!=="boolean")throw new RangeError("Invalid or duplicate occurrence");
  seen.add(item.id);const asset=assets.get(item.assetId);
  if(!validated.has(item.assetId))validated.set(item.assetId,validateAsset(asset));
  const a=validated.get(item.assetId),{cueIn,cueOut,rate,overlap}=item;
  if([cueIn,cueOut,rate,overlap].some(x=>!Number.isFinite(x))||cueIn<0||cueOut>a.duration||cueIn>=cueOut||rate<.5||rate>2||overlap<0||overlap>180)throw new RangeError("Cue range, playback rate or overlap is invalid");
  const played=(cueOut-cueIn)/rate,prev=spans.at(-1),older=spans.at(-2);
  if((!prev&&overlap!==0)||(prev&&overlap>=prev.end-prev.start)||(overlap>=played))throw new RangeError("Overlap must be shorter than both adjacent played portions; first overlap must be zero");
  const start=prev?prev.end-overlap:0,end=start+played;
  if(older&&start<older.end-1e-7)throw new RangeError("Three-way overlaps are not supported");
  if(end>7200)throw new RangeError("Set exceeds two hours");
  const lane=overlap>0&&prev?1-prev.lane:0;
  const frames=[];
  for(const f of a.frames){const left=Math.max(f.start,cueIn),right=Math.min(f.end,cueOut);if(right>left)frames.push({...f,sourceStart:left,sourceEnd:right,start:start+(left-cueIn)/rate,end:start+(right-cueIn)/rate});}
  const bandProfile=a.bandProfile;
  const fine=bandProfile?{bandUpperHz:bandProfile.upperHz,bandFrames:bandProfile.frames.flatMap(f=>{
   const left=Math.max(f.start,cueIn),right=Math.min(f.end,cueOut);
   return right>left?[{powers:f.powers,start:start+(left-cueIn)/rate,end:start+(right-cueIn)/rate}]:[];
  })}:{};
  spans.push({...item,name:asset.name,start,end,lane,frames,...fine});duration=end;overlapSec+=overlap;
 }
 return {duration,overlapSec,spans};
}

export function sourceAt(plan,time){
 if(!Number.isFinite(time))throw new RangeError("Invalid set time");
 if(time<0||time>=plan.duration)return [];
 return plan.spans.filter(s=>time>=s.start&&time<s.end).map(s=>{const sourceSec=s.cueIn+(time-s.start)*s.rate;const frame=s.frames.find(f=>time>=f.start-1e-9&&time<f.end)??null;return {id:s.id,name:s.name,sourceSec,frame,lane:s.lane};});
}

function checkLocks(before,after){for(let i=0;i<before.length;i++)if(before[i].locked&&after[i]?.id!==before[i].id)throw new RangeError("A fixed-position lock would be moved or removed")}

export function moveOccurrence(assets,items,from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length)throw new RangeError("Invalid move");
 const next=items.slice();next.splice(to,0,next.splice(from,1)[0]);checkLocks(items,next);buildSetPlan(assets,next);return next;
}

export function removeOccurrence(assets,items,index){
 if(!Number.isInteger(index)||index<0||index>=items.length)throw new RangeError("Invalid removal");
 const next=items.filter((_,i)=>i!==index);checkLocks(items,next);buildSetPlan(assets,next);return next;
}
