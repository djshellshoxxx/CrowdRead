import {checkDeclaredBudget} from "./decode-budget.mjs";
import {verifySourceBytes} from "./source-identity.mjs";
// Bounded two-source offline audition. No audio persisted or network access.
export const RATE=44100, MAX_WINDOW=30, MAX_FILE=128*1024*1024, MAX_SAMPLES=48e6;
const finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
export const neutral=()=>({gain:0,low:0,mid:0,high:0});
export function auditionWindow(a,b,offset=0){
 const duration=a.end-b.start;
 if(!finite(duration,0.001,180)||!finite(offset,0,Math.max(0,duration-.001)))throw new RangeError("Invalid overlap window");
 const start=b.start+offset,seconds=Math.min(MAX_WINDOW,duration-offset);
 const sources=[a,b].map(s=>{
  if(!finite(s.rate,.5,2)||!finite(s.cueIn,0,720)||!finite(s.cueOut,0,720))throw new RangeError("Invalid source cues");
  const from=s.cueIn+(start-s.start)*s.rate,until=from+seconds*s.rate;
  if(!finite(from,s.cueIn-1e-6,s.cueOut)||until>s.cueOut+1e-6)throw new RangeError("Window outside source cues");
  return {from:Math.max(s.cueIn,from),until,rate:s.rate};
 });
 return {offset,duration,seconds,sources};
}
export function gains(progress,curve){
 if(!finite(progress,0,1))throw new RangeError("Invalid fade progress");
 if(curve==="linear")return [1-progress,progress];
 if(curve==="equal-power")return [Math.cos(progress*Math.PI/2),Math.sin(progress*Math.PI/2)];
 throw new RangeError("Unknown fade");
}
export function validateTreatment(t){
 if(!t||!Array.isArray(t.decks)||t.decks.length!==2||!["linear","equal-power"].includes(t.curve))throw new RangeError("Invalid treatment");
 for(const d of t.decks)for(const key of ["gain","low","mid","high"])if(!finite(d?.[key],-24,6))throw new RangeError("Gain/EQ must be -24 to +6 dB");
 return t;
}
export function measure(channels){
 let peak=0,sum=0,count=0,over=0;
 if(!channels.length)throw new RangeError("No audio");
 for(const ch of channels)for(const v of ch){
  if(!Number.isFinite(v))throw new RangeError("Nonfinite rendered audio");
  const p=Math.abs(v);peak=Math.max(peak,p);sum+=v*v;count++;if(p>1)over++;
 }
 if(!count)throw new RangeError("Empty audio");
 return {peak,peakDbfs:peak?20*Math.log10(peak):null,rmsDbfs:sum?10*Math.log10(sum/count):null,overFullScaleSamples:over,samples:count};
}
export function sharedAttenuation(...peaks){
 if(!peaks.length||peaks.some(p=>!finite(p,0,Number.MAX_VALUE)))throw new RangeError("Invalid peak");
 return Math.min(1,.5/Math.max(...peaks,Number.MIN_VALUE));
}
export function encodeWav(channels,scale){
 if(channels.length!==2||channels[0].length!==channels[1].length||channels[0].length<1||channels[0].length>RATE*MAX_WINDOW||!finite(scale,0,1))throw new RangeError("Invalid stereo preview");
 const n=channels[0].length,bytes=new ArrayBuffer(44+n*4),v=new DataView(bytes);
 const str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
 str(0,"RIFF");v.setUint32(4,36+n*4,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,"data");v.setUint32(40,n*4,true);
 for(let i=0;i<n;i++)for(let c=0;c<2;c++){const sample=channels[c][i]*scale;if(!finite(sample,-1,1))throw new RangeError("Invalid preview sample");v.setInt16(44+i*4+c*2,Math.round(sample*(sample<0?32768:32767)),true);}
 return bytes;
}
export async function decodeDeck(file,expectedDuration,remaining=MAX_SAMPLES,expectedHash){
 if(!file||!finite(file.size,1,MAX_FILE))throw new RangeError("Choose a local file under 128 MiB");
 const bytes=await file.arrayBuffer();
 checkDeclaredBudget(bytes,{outputRate:RATE,maxSeconds:720,maxChannels:2,maxSamples:remaining});
 await verifySourceBytes(bytes,expectedHash);
 const buffer=await new OfflineAudioContext(2,1,RATE).decodeAudioData(bytes);
 if(!finite(buffer.duration,.001,720)||buffer.numberOfChannels<1||buffer.numberOfChannels>2||buffer.length*buffer.numberOfChannels>remaining)throw new RangeError("Decoded audition budget exceeded (48M combined samples; mono/stereo only)");
 if(Math.abs(buffer.duration-expectedDuration)>.1)throw new RangeError("Selected file duration does not match planned source (±0.1 s)");
 return buffer;
}
// Native decoders at the 22.05 kHz analysis and 44.1 kHz audition rates
// can round the same encoded source's end by a sample at either rate.
// Permit only that bounded rounding, never a materially truncated cue.
export const END_ROUNDING_SECONDS=1/22050+1/RATE;
export function deckRenderDuration(bufferDuration,from,until,actual,rate){
 if(!finite(bufferDuration,.001,720)||!finite(from,0,bufferDuration)||from>=bufferDuration||
    !finite(until,from,720+1e-6)||until<=from||!finite(actual,1/RATE,MAX_WINDOW)||!finite(rate,.5,2)||
    until-bufferDuration>END_ROUNDING_SECONDS+1e-9)
  throw new RangeError("Selected file is shorter than cue window");
 return Math.min(bufferDuration-from,actual*rate,until-from);
}
export async function renderAudition(buffers,window,treatment){
 validateTreatment(treatment);
 const length=Math.floor(window.seconds*RATE);
 if(length<1||length>MAX_WINDOW*RATE)throw new RangeError("Invalid render length");
 const ctx=new OfflineAudioContext(2,length,RATE);
 for(let i=0;i<2;i++){
  const {from,until,rate}=window.sources[i],buffer=buffers[i],d=treatment.decks[i];
  if(!buffer)throw new RangeError("Missing decoded source");
  const sourceDuration=deckRenderDuration(buffer.duration,from,until,length/RATE,rate);
  const source=ctx.createBufferSource();source.buffer=buffer;source.playbackRate.value=rate;
  let node=source;
  for(const [type,hz,key] of [["lowshelf",150,"low"],["peaking",650,"mid"],["highshelf",2000,"high"]]){
   const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=.707;f.gain.value=d[key];node.connect(f);node=f;
  }
  const gain=ctx.createGain();node.connect(gain);gain.connect(ctx.destination);
  const curve=new Float32Array(1025),trim=10**(d.gain/20),actual=length/RATE;
  for(let j=0;j<curve.length;j++){
   const t=actual*j/(curve.length-1);
   // Fade only the excerpt's edges to avoid audition start/stop clicks.
   const edge=Math.min(1,t/.01,(actual-t)/.01);
   curve[j]=trim*gains(Math.max(0,Math.min(1,(window.offset+t)/window.duration)),treatment.curve)[i]*edge;
  }
  gain.gain.setValueCurveAtTime(curve,0,actual);
  source.start(0,from,sourceDuration);
 }
 const rendered=await ctx.startRendering();
 const channels=[rendered.getChannelData(0),rendered.getChannelData(1)];
 return {channels,metrics:measure(channels)};
}
