import { fftFactory } from './dsp.js';

const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));

export const PARAMS={
  "noveltyThreshold": {
    "min": 0.005,
    "max": 0.25,
    "step": 0.005,
    "value": 0.025,
    "label": "Boundary novelty threshold"
  },
  "bassReturn": {
    "min": 0.05,
    "max": 0.5,
    "step": 0.01,
    "value": 0.15,
    "label": "Bass share rise threshold"
  },
  "onsetReturn": {
    "min": 0.05,
    "max": 0.6,
    "step": 0.01,
    "value": 0.23,
    "label": "Normalized onset-rate rise threshold"
  },
  "levelReturn": {
    "min": 0.03,
    "max": 0.5,
    "step": 0.01,
    "value": 0.13,
    "label": "Relative level rise threshold"
  },
  "attack": {
    "min": 0.01,
    "max": 0.6,
    "step": 0.01,
    "value": 0.3,
    "label": "Tension attack / second"
  },
  "decay": {
    "min": 0.01,
    "max": 0.7,
    "step": 0.01,
    "value": 0.12,
    "label": "Ordinary tension decay / second"
  },
  "releaseDecay": {
    "min": 0.1,
    "max": 0.95,
    "step": 0.01,
    "value": 0.65,
    "label": "Drop release fraction"
  }
};

export function extractRhythm(pcm,sr){
 if(!(pcm instanceof Float32Array)||!Number.isInteger(sr)||sr<16000||sr>48000||!pcm.length||pcm.length/sr>720)throw RangeError("Unsupported rhythm input");
 for(const x of pcm)if(!Number.isFinite(x))throw RangeError("Nonfinite PCM");
 const duration=pcm.length/sr,n=1024,hop=Math.round(sr/50),spec=fftFactory(n),pad=new Float32Array(n),prev=new Float64Array(n/2+1);
 const rows=Array.from({length:Math.ceil(duration)},(_,i)=>({start:i,end:Math.min(i+1,duration),count:0,sum:0,onsets:0}));
 let active=false,lastOnset=-Infinity,base=0,prevPower=0;
 for(let pos=0;pos<pcm.length;pos+=hop){
  const len=Math.min(n,pcm.length-pos),time=(pos+len/2)/sr,bin=rows[Math.min(rows.length-1,Math.floor(time))];let power=0;
  for(let j=0;j<len;j++)power+=pcm[pos+j]**2;power/=len;
  if(power<1e-10){active=false;prevPower=0;base*=.98;continue;}
  let m;if(len===n)m=spec(pcm,pos);else{pad.fill(0);pad.set(pcm.subarray(pos,pos+len));m=spec(pad,0);}
  let sum=0;for(let k=1;k<m.length;k++)sum+=m[k];
  if(sum<=0){active=false;continue;}
  let flux=0;for(let k=1;k<m.length;k++){const v=m[k]/sum;flux+=Math.max(0,v-prev[k]);prev[k]=v;}
  if(!active)flux=pos===0?0:1;
  const ampRise=active?clamp(Math.log10(power/Math.max(prevPower,1e-12))*.32):flux;
  const strength=Math.max(flux,ampRise);
  bin.sum+=clamp(flux);bin.count++;
  if(strength>Math.max(.14,base*3)&&time-lastOnset>=.09){bin.onsets++;lastOnset=time;}
  base=.94*base+.06*strength;prevPower=power;active=true;
 }
 return rows.map(r=>({start:r.start,end:r.end,onsetsPerSec:r.onsets/(r.end-r.start),flux:r.count?clamp(r.sum/r.count):null}));
}

export function selectRhythmChannel(channels){
 let best=0,max=-1;
 for(let i=0;i<channels.length;i++){let sum=0,n=0;const c=channels[i];for(let j=0;j<c.length;j+=97){sum+=c[j]*c[j];n++;}const p=n?sum/n:0;if(p>max){max=p;best=i;}}
 return best;
}

export function joinFeatures(overview,rhythm){
 if(overview.frames.length!==rhythm.length)throw RangeError("Feature count mismatch");
 return overview.frames.map((f,i)=>{const r=rhythm[i];if(Math.abs(f.start-r.start)>1e-7||Math.abs(f.end-r.end)>1e-7)throw RangeError("Feature timebase mismatch");return {...f,onsetsPerSec:r.onsetsPerSec,flux:r.flux};});
}

export function structure(frames,options={}){
 if(!Array.isArray(frames)||!frames.length||frames.length>720)throw RangeError("Expected 1–720 source frames");
 const p={};for(const [k,v] of Object.entries(PARAMS)){const x=Object.hasOwn(options,k)?options[k]:v.value;if(!Number.isFinite(x)||x<v.min||x>v.max)throw RangeError("Invalid parameter: "+k);p[k]=x;}
 let end=0;for(let i=0;i<frames.length;i++){const f=frames[i];if(!f||!Number.isFinite(f.start)||!Number.isFinite(f.end)||Math.abs(f.start-end)>1e-6||f.end<=f.start||f.end-f.start>1.000001||(i<frames.length-1&&Math.abs(f.end-f.start-1)>1e-6))throw RangeError("Invalid 1 Hz timebase");
  for(const k of ["rmsDbfs","centroidHz","flux","onsetsPerSec"])if(f[k]!==null&&!Number.isFinite(f[k]))throw RangeError("Nonfinite "+k);
  if(f.bands!==null&&(!Array.isArray(f.bands)||f.bands.length!==3||f.bands.some(v=>!Number.isFinite(v)||v<0||v>1)))throw RangeError("Invalid bands");
  if((f.flux!==null&&(f.flux<0||f.flux>1))||(f.onsetsPerSec!==null&&f.onsetsPerSec<0)||(f.centroidHz!==null&&f.centroidHz<0))throw RangeError("Invalid feature range");end=f.end;
 }
 const overrides=k=>{const a=options[k]??[];if(!Array.isArray(a)||a.length>720||a.some(v=>!Number.isInteger(v)||v<0||v>=frames.length))throw RangeError("Invalid "+k);return new Set(a);};
 const manual=overrides("manualDrops"),excluded=overrides("excludedDrops");
 const levels=frames.map(f=>f.rmsDbfs).filter(v=>v!==null).sort((a,b)=>a-b),reference=levels[Math.floor((levels.length-1)*.95)]??0;
 const x=frames.map(f=>f.rmsDbfs===null||f.rmsDbfs<-95||f.bands===null||f.centroidHz===null||f.flux===null||f.onsetsPerSec===null?null:[clamp((f.rmsDbfs-reference+40)/40),f.bands[0],clamp(f.centroidHz/6000),clamp(f.onsetsPerSec/10),f.flux]);
 const mean=(a,b)=>{if(a<0||b>x.length||a>=b)return null;const m=[0,0,0,0,0];for(let i=a;i<b;i++){if(!x[i])return null;for(let j=0;j<m.length;j++)m[j]+=x[i][j];}return m.map(v=>v/(b-a));};
 // For a squared-distance similarity kernel, checkerboard cross-minus-within
 // contrast is the squared difference of the window means (including diagonal).
 const novelty=frames.map((f,i)=>{let best=null;for(const w of [2,4,8]){const a=mean(i-w,i),b=mean(i,i+w);if(a&&b){const score=a.reduce((s,v,j)=>s+(v-b[j])**2,0)/a.length;best=Math.max(best??0,score);}}return best;});
 const scored=[];
 for(let i=2;i+2<=x.length;i++){
  const a=mean(i-2,i),b=mean(i,i+2);if(!a||!b||(novelty[i]??0)<p.noveltyThreshold)continue;
  const dl=b[0]-a[0],db=b[1]-a[1],dn=b[3]-a[3];
  if(dl>=p.levelReturn&&(db>=p.bassReturn||dn>=p.onsetReturn&&db>=-.1))scored.push({i,score:(novelty[i]??0)+dl+Math.max(0,db)+Math.max(0,dn),evidence:{levelDelta:dl,bassDelta:db,onsetDelta:dn,novelty:novelty[i]}});
 }
 scored.sort((a,b)=>b.score-a.score||a.i-b.i);const chosen=[];
 for(const c of scored){if(!chosen.some(d=>Math.abs(d.i-c.i)<5))chosen.push(c);}
 const drops=chosen.filter(c=>!excluded.has(c.i)&&!manual.has(c.i)).map(c=>({timeSec:c.i,source:"candidate",evidence:c.evidence,strength:clamp(c.score)}));
 for(const i of manual)if(!excluded.has(i))drops.push({timeSec:i,source:"manual",evidence:null,strength:1});
 drops.sort((a,b)=>a.timeSec-b.timeSec);
 const dropMap=new Map(drops.map(d=>[d.timeSec,d])),curve=[];let state=0,hold=0;
 for(let i=0;i<frames.length;i++){
  const f=frames[i],v=x[i],drop=dropMap.get(i),dt=f.end-f.start;
  if(!v){state=0;hold=0;curve.push({start:f.start,end:f.end,tension:null,release:null,intensity:null,novelty:novelty[i],drive:null});continue;}
  const prior=mean(i-4,i-2),current=mean(i-1,i+1);
  const drive=prior&&current?clamp(2.4*Math.max(0,current[2]-prior[2])+1.5*Math.max(0,current[3]-prior[3])+Math.max(0,current[4]-prior[4])+.8*Math.max(0,prior[1]-current[1])):0;
  if(drop){curve.push({start:f.start,end:f.end,tension:state,release:drop.strength,intensity:clamp(.55*v[0]+.25*v[1]+.2*v[3]),novelty:novelty[i],drive});state*=1-p.releaseDecay;hold=2;continue;}
  const effective=hold>0?0:drive;if(hold>0)hold--;
  state=clamp(state*(1-p.decay*dt*(1-effective))+p.attack*effective*dt*(1-state));
  curve.push({start:f.start,end:f.end,tension:state,release:0,intensity:clamp(.55*v[0]+.25*v[1]+.2*v[3]),novelty:novelty[i],drive});
 }
 const boundaries=new Set([0,frames.length,...drops.map(d=>d.timeSec)]);
 const peaks=novelty.map((score,i)=>({score:score??0,i})).filter(c=>c.i>0&&c.score>=p.noveltyThreshold&&c.score>=(novelty[c.i-1]??0)&&c.score>=(novelty[c.i+1]??0)).sort((a,b)=>b.score-a.score||a.i-b.i);
 for(const c of peaks)if([...boundaries].every(i=>Math.abs(i-c.i)>=3))boundaries.add(c.i);
 for(const d of drops){let i=d.timeSec-1;while(i>Math.max(0,d.timeSec-12)&&(curve[i].drive??0)>.10)i--;const a=i+1;if(d.timeSec-a>=2&&[...boundaries].every(k=>Math.abs(k-a)>=2))boundaries.add(a);}
 // Distinguish silent/missing spans, even when no similarity kernel can be computed.
 for(let i=1;i<x.length;i++)if((x[i]===null)!==(x[i-1]===null))boundaries.add(i);
 const ordered=[...boundaries].sort((a,b)=>a-b),segments=[];
 for(let k=0;k<ordered.length-1;k++){
  const a=ordered[k],b=ordered[k+1],rows=curve.slice(a,b),valid=rows.filter(r=>r.intensity!==null),avg=fn=>valid.length?valid.reduce((s,r)=>s+fn(r),0)/valid.length:0;
  let label="unknown";
  if(valid.length===rows.length&&valid.length){
   const nextDrop=drops.some(d=>d.timeSec===b);
   label=dropMap.has(a)?"drop":nextDrop&&avg(r=>r.drive??0)>.09?"build":avg(r=>r.intensity??0)<.38?(a===0?"intro":b===frames.length?"outro":"breakdown"):"groove";
  }
  segments.push({start:frames[a].start,end:frames[b-1].end,label,source:label==="drop"&&dropMap.get(a)?.source==="manual"?"manual":"candidate"});
 }
 return {modelVersion:"structure-tension-v1",settings:p,drops,segments,curve,referenceRmsDbfs:levels.length?reference:null};
}

export function compareTension(prediction,ratings){
 if(!Array.isArray(prediction)||!Array.isArray(ratings)||prediction.length!==ratings.length)throw RangeError("Expected aligned equal-length arrays");
 const pairs=[];for(let i=0;i<prediction.length;i++){const a=prediction[i],b=ratings[i];if(a!==null&&(!Number.isFinite(a)||a<0||a>1)||b!==null&&(!Number.isFinite(b)||b<0||b>100))throw RangeError("Invalid tension or rating");if(a!==null&&b!==null)pairs.push([a,b/100]);}
 const n=pairs.length;if(!n)return {n,pearson:null,mae:null,coverage:0};
 const mx=pairs.reduce((s,p)=>s+p[0],0)/n,my=pairs.reduce((s,p)=>s+p[1],0)/n;let xx=0,yy=0,xy=0,mae=0;
 for(const [a,b] of pairs){xx+=(a-mx)**2;yy+=(b-my)**2;xy+=(a-mx)*(b-my);mae+=Math.abs(a-b);}
 return {n,pearson:n>=3&&xx>1e-12&&yy>1e-12?clamp(xy/Math.sqrt(xx*yy),-1,1):null,mae:mae/n,coverage:n/prediction.length};
}
