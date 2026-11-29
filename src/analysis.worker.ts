import { analyze, waveform } from "./dsp.js";
import type { Analysis } from "./dsp.js";
export type Request = { pcm: Float32Array; sampleRate: number };
export type Reply = {kind:"wave";peaks:Float32Array} | {kind:"result";analysis:Analysis} | {kind:"error";message:string};
const scope=self as unknown as {onmessage:((e:MessageEvent<Request>)=>void)|null;postMessage(m:Reply,t?:Transferable[]):void};
scope.onmessage=({data})=>{
  try {
    const peaks=waveform(data.pcm);
    scope.postMessage({kind:"wave",peaks},[peaks.buffer as ArrayBuffer]);
    scope.postMessage({kind:"result",analysis:analyze(data.pcm,data.sampleRate)});
  } catch(e) {
    scope.postMessage({kind:"error",message:e instanceof Error?e.message:"Analysis failed"});
  }
};
