// Cue-local source-only diagnostics over the existing mapped overview frames.
// RMS is full-frame mean-square amplitude; FFT shares sample two windows/second.
// Their product is a proxy, not measured absolute band power or rendered audio.
export const BAND_PROXY_VERSION="source-band-overlap-v1";
const db=p=>p>0?10*Math.log10(p):null;
function powers(f){
 if(!f)return null;
 if(f.rmsDbfs===null)return f.peak===0?[0,0,0]:null;
 // The overview analyzer floors nonzero RMS at -120 dBFS. Reject values
 // outside the possible Float32 PCM range (including implausible imports).
 if(!Number.isFinite(f.rmsDbfs)||f.rmsDbfs< -120||f.rmsDbfs>800||!f.bands)return null;
 const p=10**(f.rmsDbfs/10);
 return f.bands.map(x=>p*x);
}
export function transitionBands(plan){
 const out=[];
 for(let k=1;k<plan.spans.length;k++){
  const a=plan.spans[k-1],b=plan.spans[k],start=b.start,end=Math.min(a.end,b.end),duration=Math.max(0,end-start);
  if(duration===0){out.push({from:a.id,to:b.id,start,end:start,duration:0,knownSeconds:0,coverage:null,bands:null});continue;}
  let i=0,j=0,known=0;
  const sums=Array.from({length:3},()=>({a:0,b:0,shared:0,peak:0,peakTime:null}));
  // Intersect actual mapped half-open frame intervals, not track-wide averages
  // or sampled cursor positions. O(n+m), including unequal playback rates.
  while(i<a.frames.length&&j<b.frames.length){
   const fa=a.frames[i],fb=b.frames[j],left=Math.max(start,fa.start,fb.start),right=Math.min(end,fa.end,fb.end);
   if(right>left){
    const pa=powers(fa),pb=powers(fb),dt=right-left;
    if(pa&&pb){known+=dt;for(let n=0;n<3;n++){
     const s=sums[n],shared=Math.min(pa[n],pb[n]);
     s.a+=pa[n]*dt;s.b+=pb[n]*dt;s.shared+=shared*dt;
     if(shared>s.peak){s.peak=shared;s.peakTime=left+dt/2;}
    }}
   }
   if(fa.end<=fb.end)i++;
   if(fb.end<=fa.end)j++;
   if(Math.min(fa.end,fb.end)>=end)break;
  }
  const bands=known>0?sums.map(s=>({sourceADbfs:db(s.a/known),sourceBDbfs:db(s.b/known),
   sharedDbfs:db(s.shared/known),sharedFraction:s.a+s.b>0?Math.min(1,2*s.shared/(s.a+s.b)):null,
   peakSharedDbfs:db(s.peak),peakSetSec:s.peakTime})):null;
  out.push({from:a.id,to:b.id,start,end,duration,knownSeconds:Math.min(duration,known),coverage:Math.min(1,known/duration),bands});
 }
 return out;
}
