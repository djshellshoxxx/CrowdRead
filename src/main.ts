import type { Reply, Request } from "./analysis.worker";
import { createVisuals } from "./visuals.js";
import { createTechniques } from "./techniques-ui";
import { createStructurePanel } from "./structure-ui";
function element<T extends HTMLElement>(id:string):T {const node=document.getElementById(id);if(!node)throw new Error("Missing UI element: "+id);return node as T;}
const input=element<HTMLInputElement>("file"),cancel=element<HTMLButtonElement>("cancel"),status=element<HTMLParagraphElement>("status"),duration=element<HTMLParagraphElement>("duration"),tempo=element<HTMLParagraphElement>("tempo"),key=element<HTMLParagraphElement>("key");
const visuals=createVisuals(),techniques=createTechniques(),structurePanel=createStructurePanel(),MAX_BYTES=128*1024*1024,MAX_SECONDS=720,MAX_DECODED=48e6;
let worker:Worker|undefined,epoch=0,decoding=false;
function reset(message="No audio loaded."){
  epoch++;worker?.terminate();worker=undefined;visuals.reset();techniques.reset();structurePanel.reset();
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
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>MAX_SECONDS||buffer.numberOfChannels>8||buffer.length*buffer.numberOfChannels>MAX_DECODED)throw new Error("Decoded audio exceeds the duration, channel or sample limit.");
    const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch).slice());
    duration.textContent="Duration "+Math.floor(buffer.duration/60)+":"+String(Math.floor(buffer.duration%60)).padStart(2,"0")+" • "+buffer.sampleRate+" Hz analysis • "+buffer.numberOfChannels+" channels";
    visuals.setMedia(file);
    const local=new Worker(new URL("./analysis.worker.ts",import.meta.url),{type:"module"});worker=local;
    const finish=()=>{local.terminate();if(worker===local)worker=undefined;};
    local.onmessage=(event:MessageEvent<Reply>)=>{
      if(run!==epoch){finish();return;}const data=event.data;
      if(data.kind==="wave"){visuals.setWave(data.peaks);status.textContent="Waveform ready; analysing features…";return;}
      if(data.kind==="progress"){status.textContent="Analysing features locally: "+Math.round(data.progress*100)+"%";return;}
      if(data.kind==="overview"){visuals.setOverview(data.overview,file.name);techniques.setOverview(data.overview.duration);status.textContent="Features ready; estimating BPM and key…";return;}
      if(data.kind==="structure"){structurePanel.setFeatures(data.frames,data.rhythmChannel);return;}
      if(data.kind==="techniques"){techniques.setCandidates(data.events);return;}
      if(data.kind==="error"){status.textContent="Analysis failed: "+data.message;finish();return;}
      tempo.textContent=data.analysis.tempo.length?data.analysis.tempo.map((p,i)=>(i?"Alternative: ":"Primary: ")+p.bpm.toFixed(1)).join("\n"):"Unknown — insufficient periodicity";
      key.textContent=data.analysis.key.length?data.analysis.key.map((p,i)=>(i?"Alternative: ":"Primary: ")+p.label+" / "+p.camelot).join("\n"):"Unknown — insufficient tonal evidence";
      status.textContent="Analysis complete (experimental): "+file.name;finish();
    };
    local.onerror=()=>{if(run===epoch)status.textContent="Analysis worker failed.";finish();};
    status.textContent="Analysing locally…";const message:Request={channels,sampleRate:buffer.sampleRate};local.postMessage(message,channels.map(ch=>ch.buffer as ArrayBuffer));
  } catch(e) {
    if(run===epoch){worker?.terminate();worker=undefined;visuals.reset();techniques.reset();structurePanel.reset();duration.textContent="Duration —";status.textContent="Unable to analyse file: "+(e instanceof Error?e.message:"Unsupported audio or browser");}
  } finally {decoding=false;input.disabled=false;}
}
input.addEventListener("change",()=>{const file=input.files?.[0];if(file&&!decoding)void load(file);});
window.addEventListener("pagehide",()=>reset());
