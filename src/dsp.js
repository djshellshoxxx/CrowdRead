// CrowdRead Phase 0 baseline: positive log spectral flux, autocorrelation, K-S chroma profiles.

const MAJOR=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];

const MINOR=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];

const NOTES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];

const MAJOR_WHEEL=[8,3,10,5,12,7,2,9,4,11,6,1];

const MINOR_WHEEL=[5,12,7,2,9,4,11,6,1,8,3,10];

export function fftFactory(n){
  const r=new Float64Array(n),i=new Float64Array(n),w=new Float64Array(n),rev=new Uint32Array(n),c=new Float64Array(n/2),s=new Float64Array(n/2),m=new Float64Array(n/2+1);
  for(let k=0;k<n;k++){let x=k,y=0;for(let b=n;b>1;b>>=1){y=y*2+(x&1);x>>=1;}rev[k]=y;w[k]=.5-.5*Math.cos(2*Math.PI*k/(n-1));if(k<n/2){c[k]=Math.cos(2*Math.PI*k/n);s[k]=-Math.sin(2*Math.PI*k/n);}}
  return (pcm,offset)=>{for(let k=0;k<n;k++){r[rev[k]]=pcm[offset+k]*w[k];i[rev[k]]=0;}for(let z=2;z<=n;z*=2){let half=z/2,stride=n/z;for(let start=0;start<n;start+=z)for(let k=0;k<half;k++){let a=start+k,b=a+half,j=k*stride,v=r[b]*c[j]-i[b]*s[j],u=r[b]*s[j]+i[b]*c[j];r[b]=r[a]-v;i[b]=i[a]-u;r[a]+=v;i[a]+=u;}}for(let k=0;k<m.length;k++)m[k]=Math.hypot(r[k],i[k]);return m;};
}

export function waveform(pcm,maxBins=1200){
  if(!Number.isInteger(maxBins)||maxBins<1)throw new Error("Invalid waveform size");
  const count=Math.min(maxBins,pcm.length),out=new Float32Array(count*2);
  for(let i=0;i<count;i++){const a=Math.floor(i*pcm.length/count),b=Math.floor((i+1)*pcm.length/count);let lo=Infinity,hi=-Infinity;for(let j=a;j<b;j++){lo=Math.min(lo,pcm[j]);hi=Math.max(hi,pcm[j]);}out[2*i]=lo;out[2*i+1]=hi;}
  return out;
}

function tempoEstimate(pcm,sr){
  if(pcm.length<sr*4)return [];
  const n=1024,hop=Math.max(1,Math.round(sr/100)),spectrum=fftFactory(n),prev=new Float64Array(n/2+1),env=[];
  for(let start=0;start+n<=pcm.length;start+=hop){const m=spectrum(pcm,start);let flux=0;for(let k=1;k<m.length;k++){const v=Math.log1p(m[k]);flux+=Math.max(0,v-prev[k]);prev[k]=v;}env.push(start===0?0:flux);}
  const mean=env.reduce((a,b)=>a+b,0)/env.length,x=env.map(v=>Math.max(0,v-mean)),hz=sr/hop,min=Math.floor(60*hz/220),max=Math.ceil(60*hz/55),c=new Float64Array(max+2);
  for(let lag=min-1;lag<=max+1;lag++){let xy=0,xx=0,yy=0;for(let i=lag;i<x.length;i++){xy+=x[i]*x[i-lag];xx+=x[i]*x[i];yy+=x[i-lag]*x[i-lag];}c[lag]=xx*yy>0?xy/Math.sqrt(xx*yy):0;}
  const peaks=[];for(let lag=min;lag<=max;lag++){if(c[lag]<.35||c[lag]<c[lag-1]||c[lag]<c[lag+1])continue;const d=c[lag-1]-2*c[lag]+c[lag+1],shift=d<0?Math.max(-.5,Math.min(.5,.5*(c[lag-1]-c[lag+1])/d)):0,bpm=60*hz/(lag+shift);if(bpm>=55&&bpm<=220)peaks.push({bpm:Math.round(bpm*10)/10,score:c[lag]});}
  peaks.sort((a,b)=>b.score-a.score||b.bpm-a.bpm);if(!peaks.length)return [];
  const top=peaks[0],octave=peaks.find(p=>p!==top&&(Math.abs(p.bpm/top.bpm-2)<.035||Math.abs(p.bpm/top.bpm-.5)<.02));
  return (octave?[top,octave,...peaks.filter(p=>p!==top&&p!==octave)]:peaks).slice(0,3);
}

function correlation(a,b){const ma=a.reduce((s,v)=>s+v,0)/a.length,mb=b.reduce((s,v)=>s+v,0)/b.length;let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;ab+=x*y;aa+=x*x;bb+=y*y;}return aa*bb>0?ab/Math.sqrt(aa*bb):0;}

function keyEstimate(pcm,sr){
  const n=8192,hop=8192,spectrum=fftFactory(n),chroma=new Float64Array(12);let frames=0;
  for(let start=0;start+n<=pcm.length;start+=hop){
    const m=spectrum(pcm,start),lo=Math.max(2,Math.ceil(55*n/sr)),hi=Math.min(m.length-2,Math.floor(2000*n/sr));let max=0,total=0;
    for(let k=lo;k<=hi;k++){max=Math.max(max,m[k]);total+=m[k]*m[k];}
    if(max<.01||total===0)continue;const frame=new Float64Array(12);let peakPower=0;
    for(let k=lo;k<=hi;k++){if(m[k]<max*.08||m[k]<=m[k-1]||m[k]<m[k+1])continue;const a=Math.log(Math.max(1e-12,m[k-1])),b=Math.log(m[k]),c=Math.log(Math.max(1e-12,m[k+1])),d=a-2*b+c,delta=d<0?Math.max(-.5,Math.min(.5,.5*(a-c)/d)):0,midi=69+12*Math.log2((k+delta)*sr/n/440),note=Math.round(midi);if(Math.abs(note-midi)>.38)continue;frame[((note%12)+12)%12]+=m[k];peakPower+=m[k]*m[k];}
    const sum=frame.reduce((a,b)=>a+b,0);if(sum<=0||peakPower/total<.2)continue;for(let i=0;i<12;i++)chroma[i]+=frame[i]/sum;frames++;
  }
  if(frames<2)return [];const ordered=[];
  for(let tonic=0;tonic<12;tonic++)for(const mode of ["major","minor"]){const profile=mode==="major"?MAJOR:MINOR,rotated=Array.from({length:12},(_,i)=>profile[(i-tonic+12)%12]),score=correlation(chroma,rotated),wheel=mode==="major"?MAJOR_WHEEL:MINOR_WHEEL;ordered.push({label:NOTES[tonic]+" "+mode,camelot:wheel[tonic]+(mode==="major"?"B":"A"),score});}
  ordered.sort((a,b)=>b.score-a.score);return ordered[0].score>=.6?ordered.slice(0,3):[];
}

export function analyze(pcm,sr){if(!(pcm instanceof Float32Array)||!Number.isFinite(sr)||sr<16000||sr>48000||!pcm.length)throw new Error("Unsupported PCM input");let power=0;for(const v of pcm){if(!Number.isFinite(v))throw new Error("Invalid PCM sample");power+=v*v;}if(Math.sqrt(power/pcm.length)<1e-5)return {tempo:[],key:[]};return {tempo:tempoEstimate(pcm,sr),key:keyEstimate(pcm,sr)};}
