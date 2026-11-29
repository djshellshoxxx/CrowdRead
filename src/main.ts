import type { Reply, Request } from "./analysis.worker";
function element<T extends HTMLElement>(id:string):T {const node=document.getElementById(id);if(!node)throw new Error("Missing UI element: "+id);return node as T;}
const input=element<HTMLInputElement>("file"),cancel=element<HTMLButtonElement>("cancel"),status=element<HTMLParagraphElement>("status"),duration=element<HTMLParagraphElement>("duration"),tempo=element<HTMLParagraphElement>("tempo"),key=element<HTMLParagraphElement>("key"),canvas=element<HTMLCanvasElement>("wave");
const ctx=canvas.getContext("2d"),MAX_BYTES=128*1024*1024,MAX_SECONDS=720;
let worker:Worker|undefined,epoch=0,peaks:Float32Array|undefined,decoding=false;
function draw(){
  if(!ctx)return;
  const ratio=Math.min(devicePixelRatio||1,2),width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  ctx.fillStyle="#0E1116";ctx.fillRect(0,0,width,height);
  ctx.strokeStyle="#2A303A";ctx.beginPath();
  for(let i=1;i<8;i++){ctx.moveTo(i*width/8,0);ctx.lineTo(i*width/8,height);}
  for(let i=1;i<4;i++){ctx.moveTo(0,i*height/4);ctx.lineTo(width,i*height/4);}
  ctx.stroke();
  if(!peaks?.length)return;ctx.strokeStyle="#4FB6C4";ctx.beginPath();
  for(let i=0;i<peaks.length/2;i++){const x=(i+.5)*width/(peaks.length/2),y=(v:number)=>height/2-Math.max(-1,Math.min(1,v))*height*.46;ctx.moveTo(x,y(peaks[2*i]));ctx.lineTo(x,y(peaks[2*i+1]));}
  ctx.stroke();
}
if(typeof ResizeObserver!=="undefined")new ResizeObserver(draw).observe(canvas);else window.addEventListener("resize",draw);
draw();
function reset(message="No audio loaded."){
  epoch++;worker?.terminate();worker=undefined;peaks=undefined;draw();
  status.textContent=message;duration.textContent="Duration —";tempo.textContent="—";key.textContent="—";cancel.disabled=true;input.value="";
}
cancel.addEventListener("click",()=>reset(decoding?"Cancelled. Current decoder must finish before another file can load.":"Cleared."));
async function load(file:File){
  reset();const run=epoch;
  if(!file.size||file.size>MAX_BYTES){status.textContent="Choose a non-empty audio file of at most 128 MiB.";return;}
  cancel.disabled=false;input.disabled=true;decoding=true;status.textContent="Decoding locally: "+file.name;
  try {
    const offline=new OfflineAudioContext(1,1,22050);
    const buffer=await offline.decodeAudioData(await file.arrayBuffer());
    if(run!==epoch)return;
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>MAX_SECONDS)throw new Error("Decoded audio exceeds the 12-minute limit or has invalid duration.");
    const pcm=new Float32Array(buffer.length);
    for(let ch=0;ch<buffer.numberOfChannels;ch++){const samples=buffer.getChannelData(ch);for(let i=0;i<pcm.length;i++)pcm[i]+=samples[i]/buffer.numberOfChannels;}
    duration.textContent="Duration "+Math.floor(buffer.duration/60)+":"+String(Math.floor(buffer.duration%60)).padStart(2,"0")+" • "+buffer.sampleRate+" Hz analysis";
    const local=new Worker(new URL("./analysis.worker.ts",import.meta.url),{type:"module"});worker=local;
    const finish=()=>{local.terminate();if(worker===local)worker=undefined;};
    local.onmessage=(event:MessageEvent<Reply>)=>{
      if(run!==epoch){finish();return;}const data=event.data;
      if(data.kind==="wave"){peaks=data.peaks;draw();status.textContent="Waveform ready; estimating BPM and key…";return;}
      if(data.kind==="error"){status.textContent="Analysis failed: "+data.message;finish();return;}
      tempo.textContent=data.analysis.tempo.length?data.analysis.tempo.map((p,i)=>(i?"Alternative: ":"Primary: ")+p.bpm.toFixed(1)).join("\n"):"Unknown — insufficient periodicity";
      key.textContent=data.analysis.key.length?data.analysis.key.map((p,i)=>(i?"Alternative: ":"Primary: ")+p.label+" / "+p.camelot).join("\n"):"Unknown — insufficient tonal evidence";
      status.textContent="Analysis complete (experimental): "+file.name;finish();
    };
    local.onerror=()=>{if(run===epoch)status.textContent="Analysis worker failed.";finish();};
    status.textContent="Analysing locally…";const message:Request={pcm,sampleRate:buffer.sampleRate};local.postMessage(message,[pcm.buffer]);
  } catch(e) {
    if(run===epoch){worker?.terminate();worker=undefined;status.textContent="Unable to analyse file: "+(e instanceof Error?e.message:"Unsupported audio or browser");}
  } finally {decoding=false;input.disabled=false;}
}
input.addEventListener("change",()=>{const file=input.files?.[0];if(file&&!decoding)void load(file);});
window.addEventListener("pagehide",()=>reset());
