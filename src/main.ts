import {acquireAudioJob} from "./audio-job-gate.mjs";
import {checkDeclaredBudget} from "./decode-budget.mjs";
import {inspectAudioHeader,formatHint,conversionGuidance} from "./audio-format.mjs";
import {sourceHash} from "./source-identity.mjs";
import type { Reply, Request } from "./analysis.worker";
import { createVisuals } from "./visuals.js";
import { initWorkspace } from "./workspace";
import { en } from "./strings";
import { createTechniques } from "./techniques-ui";
import { createStructurePanel } from "./structure-ui";
function element<T extends HTMLElement>(id:string):T {const node=document.getElementById(id);if(!node)throw new Error("Missing UI element: "+id);return node as T;}
const input=element<HTMLInputElement>("file"),cancel=element<HTMLButtonElement>("cancel"),status=element<HTMLParagraphElement>("status"),duration=element<HTMLParagraphElement>("duration"),tempo=element<HTMLParagraphElement>("tempo"),key=element<HTMLParagraphElement>("key");
const workspace=initWorkspace(),retry=element<HTMLButtonElement>("retry-analysis");
const visuals=createVisuals(),techniques=createTechniques(),structurePanel=createStructurePanel(),MAX_BYTES=128*1024*1024,MAX_SECONDS=720,MAX_DECODED=48e6;
let worker:Worker|undefined,epoch=0,decoding=false,lastFile:File|undefined;
function reset(message:string=en.noAudio){
  epoch++;worker?.terminate();worker=undefined;visuals.reset();techniques.reset();structurePanel.reset();
  status.textContent=message;duration.textContent=en.duration;tempo.textContent="—";key.textContent="—";cancel.disabled=true;input.value="";retry.disabled=true;lastFile=undefined;workspace.setStage("idle");
}
cancel.addEventListener("click",()=>{reset(decoding?en.cancelled:en.cleared);workspace.setStage("cancelled");});
retry.addEventListener("click",()=>{if(lastFile&&!decoding)void load(lastFile);});
async function load(file:File){
  reset();const run=epoch;
  if(!file.size||file.size>MAX_BYTES){status.textContent=en.invalidFile;workspace.setStage("failed",file.name);return;}
  lastFile=file;workspace.setStage("decoding",file.name);
  cancel.disabled=false;input.disabled=true;decoding=true;status.textContent=en.decoding(file.name);
  let hint="Unidentified format", decodeAttempted=false, decoded=false;
  let release:(()=>void)|undefined;
  try {
    release=acquireAudioJob();
    const offline=new OfflineAudioContext(1,1,22050);
    const bytes=await file.arrayBuffer();
    if(run!==epoch)return;
    hint=formatHint(inspectAudioHeader(bytes));
    checkDeclaredBudget(bytes,{outputRate:22050,maxSeconds:MAX_SECONDS,maxChannels:8,maxSamples:MAX_DECODED});
    const hash=await sourceHash(bytes);
    if(run!==epoch)return;
    decodeAttempted=true;
    const buffer=await offline.decodeAudioData(bytes);
    decoded=true;
    if(run!==epoch)return;
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>MAX_SECONDS||buffer.numberOfChannels>8||buffer.length*buffer.numberOfChannels>MAX_DECODED)throw new Error(en.limit);
    const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch).slice());
    duration.textContent="Duration "+Math.floor(buffer.duration/60)+":"+String(Math.floor(buffer.duration%60)).padStart(2,"0")+" • "+buffer.sampleRate+" Hz analysis • "+buffer.numberOfChannels+" channels • Header hint: "+hint;
    visuals.setMedia(file,buffer);
    const local=new Worker(new URL("./analysis.worker.ts",import.meta.url),{type:"module"});worker=local;
    const finish=()=>{local.terminate();if(worker===local)worker=undefined;};
    local.onmessage=(event:MessageEvent<Reply>)=>{
      if(run!==epoch){finish();return;}const data=event.data;
      if(data.kind==="wave"){visuals.setWave(data.peaks);status.textContent=en.wave;workspace.setStage("features");return;}
      if(data.kind==="progress"){status.textContent=en.features(Math.round(data.progress*100));workspace.setStage("features",undefined,data.progress);return;}
      if(data.kind==="overview"){visuals.setOverview(data.overview,file.name,hash);techniques.setOverview(data.overview.duration);status.textContent=en.estimating;workspace.setStage("estimating");return;}
      if(data.kind==="structure"){structurePanel.setFeatures(data.frames,data.rhythmChannel,{sha256:hash,analysisSampleRateHz:buffer.sampleRate});return;}
      if(data.kind==="techniques"){techniques.setCandidates(data.events);return;}
      if(data.kind==="error"){status.textContent=en.error(data.message);workspace.setStage("failed");retry.disabled=false;finish();return;}
      tempo.textContent=data.analysis.tempo.length?data.analysis.tempo.map((p,i)=>(i?en.alternative:en.primary)+p.bpm.toFixed(1)).join("\n"):en.unknownTempo;
      key.textContent=data.analysis.key.length?data.analysis.key.map((p,i)=>(i?en.alternative:en.primary)+p.label+" / "+p.camelot).join("\n"):en.unknownKey;
      status.textContent=en.complete(file.name);workspace.setStage("complete");lastFile=undefined;retry.disabled=true;finish();
    };
    local.onerror=()=>{if(run===epoch){status.textContent=en.workerError;workspace.setStage("failed");retry.disabled=false;}finish();};
    status.textContent=en.analyzing;workspace.setStage("features");const message:Request={channels,sampleRate:buffer.sampleRate};local.postMessage(message,channels.map(ch=>ch.buffer as ArrayBuffer));
  } catch(e) {
    if(run===epoch){worker?.terminate();worker=undefined;visuals.reset();techniques.reset();structurePanel.reset();duration.textContent=en.duration;status.textContent=en.unable((e instanceof Error?e.message:en.unsupported)+(decodeAttempted&&!decoded?" • Header hint: "+hint+". "+conversionGuidance:""));workspace.setStage("failed");retry.disabled=false;}
  } finally {release?.();decoding=false;input.disabled=false;}
}
input.addEventListener("change",()=>{const file=input.files?.[0];if(file&&!decoding)void load(file);});
window.addEventListener("pagehide",()=>reset());
