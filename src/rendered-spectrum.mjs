import {fftFactory} from "./dsp.js";
import {RATE,MAX_WINDOW} from "./audition.mjs";

// Actual stereo render, not a sum of source proxies. Hann-weighted mean-square
// power, one-sided spectrum, bins assigned by center frequency. No LUFS/true peak.
export const FFT_SIZE=8192;
export const BANDS=Object.freeze([
 ["Below 20 Hz",0,20],["Sub",20,60],["Bass",60,150],["Low mids",150,400],
 ["Mids",400,2000],["Presence",2000,5000],["Treble",5000,10000],
 ["Air",10000,20000],["Above 20 kHz",20000,RATE/2]
].map(Object.freeze));
const VERSION="rendered-hann-power-v1";
const N=FFT_SIZE;
const binBand=Array.from({length:N/2+1},(_,k)=>{
 const hz=k*RATE/N;
 return BANDS.findIndex((b,i)=>hz>=b[1]&&(hz<b[2]||i===BANDS.length-1));
});
const hannEnergy=Array.from({length:N},(_,k)=>(.5-.5*Math.cos(2*Math.PI*k/(N-1)))**2).reduce((a,b)=>a+b,0);
const zeros=()=>Array(BANDS.length).fill(0);
const db=p=>p>0?10*Math.log10(p):null;
function summary(powers){
 const total=powers.reduce((a,b)=>a+b,0);
 // Shape below -100 dBFS is unavailable, not a bright/dark classification.
 const share=total>=1e-10? (powers[5]+powers[6]+powers[7])/total:null;
 return {powers,dbfs:powers.map(db),totalDbfs:db(total),upperShare:share,upperDbfs:db(powers[5]+powers[6]+powers[7])};
}
function mean(rows){
 const p=zeros();
 for(const row of rows)for(let i=0;i<p.length;i++)p[i]+=row[i]/rows.length;
 return summary(p);
}
export function renderedSpectrum(channels){
 if(!Array.isArray(channels)||channels.length!==2||channels.some(ch=>!(ch instanceof Float32Array))||
 channels[0].length!==channels[1].length||!channels[0].length||channels[0].length>RATE*MAX_WINDOW)
  throw new RangeError("Invalid bounded stereo render");
 for(const ch of channels)for(const v of ch)if(!Number.isFinite(v))throw new RangeError("Nonfinite rendered audio");
 const length=channels[0].length,frames=Math.floor(length/N),fft=fftFactory(N),rows=[];
 for(let j=0;j<frames;j++){
  const p=zeros();
  for(const ch of channels){
   const m=fft(ch,j*N);
   for(let k=0;k<m.length;k++){
    const multiplicity=k===0||k===N/2?1:2;
    p[binBand[k]]+=multiplicity*m[k]*m[k]/(2*N*hannEnergy);
   }
  }
  rows.push(p);
 }
 const windows=[];
 // Five FFT frames per display interval (~0.929 s); retain partial final group.
 for(let j=0;j<rows.length;j+=5){
  const end=Math.min(rows.length,j+5);
  windows.push({start:j*N/RATE,end:end*N/RATE,...mean(rows.slice(j,end))});
 }
 return {version:VERSION,rate:RATE,fftSize:N,binHz:RATE/N,duration:length/RATE,
  coveredSeconds:frames*N/RATE,coverage:frames*N/length,
  aggregate:frames?mean(rows):null,windows};
}
export function compareRenderedSpectra(a,b){
 const first=renderedSpectrum(a),second=renderedSpectrum(b);
 if(first.duration!==second.duration)throw new RangeError("A/B render lengths differ");
 const delta=(x,y)=>x===null||y===null?null:y-x;
 const compare=(x,y)=>({
  upperShareDelta:delta(x.upperShare,y.upperShare),
  upperDbDelta:delta(x.upperDbfs,y.upperDbfs)
 });
 return {version:VERSION,a:first,b:second,
  bands:first.aggregate?BANDS.map(([label,low,high],i)=>({label,low,high,
    a:first.aggregate.dbfs[i],b:second.aggregate.dbfs[i],
    delta:delta(first.aggregate.dbfs[i],second.aggregate.dbfs[i])})):[],
  windows:first.windows.map((x,i)=>({start:x.start,end:x.end,a:x.upperShare,b:second.windows[i].upperShare,
    ...compare(x,second.windows[i])}))};
}
