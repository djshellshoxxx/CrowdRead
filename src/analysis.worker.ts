import { analyze, waveform } from "./dsp.js";
import type { Analysis } from "./dsp.js";
import { detectCandidates, detectRepeats } from "./techniques.mjs";
import type { TechniqueEvent } from "./techniques.mjs";
import { extractRhythm, selectRhythmChannel, joinFeatures } from "./structure.mjs";
import type { StructureFrame } from "./structure.mjs";
import { analyzePCM } from "../visual-lab/metrics.mjs";
import type { Overview } from "../visual-lab/metrics.mjs";
export type Request = { channels: Float32Array[]; sampleRate: number };
export type Reply = {kind:"wave";peaks:Float32Array} | {kind:"overview";overview:Overview} | {kind:"techniques";events:TechniqueEvent[]} | {kind:"structure";frames:StructureFrame[];rhythmChannel:number} | {kind:"progress";progress:number} | {kind:"result";analysis:Analysis} | {kind:"error";message:string};
const scope=self as unknown as {onmessage:((e:MessageEvent<Request>)=>void)|null;postMessage(m:Reply,t?:Transferable[]):void};
scope.onmessage=({data})=>{
  try {
    const channels=data.channels;
    if(!Array.isArray(channels)||channels.length<1||channels.length>8||channels[0].length*channels.length>48e6)throw new Error("Decoded sample limit exceeded");
    const pcm=new Float32Array(channels[0].length);
    for(const ch of channels){for(let i=0;i<pcm.length;i++)pcm[i]+=ch[i]/channels.length;}
    const peaks=waveform(pcm);
    scope.postMessage({kind:"wave",peaks},[peaks.buffer as ArrayBuffer]);
    const overview=analyzePCM(channels,data.sampleRate,progress=>scope.postMessage({kind:"progress",progress}));
    scope.postMessage({kind:"overview",overview});
    const rhythmChannel=selectRhythmChannel(channels);
    scope.postMessage({kind:"structure",frames:joinFeatures(overview,extractRhythm(channels[rhythmChannel],data.sampleRate)),rhythmChannel});
    scope.postMessage({kind:"techniques",events:detectCandidates(overview,detectRepeats(pcm,data.sampleRate))});
    scope.postMessage({kind:"result",analysis:analyze(pcm,data.sampleRate)});
  } catch(e) {
    scope.postMessage({kind:"error",message:e instanceof Error?e.message:"Analysis failed"});
  }
};
