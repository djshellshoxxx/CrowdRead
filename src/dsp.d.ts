export interface TempoCandidate { bpm:number; score:number }
export interface KeyCandidate { label:string; camelot:string; score:number }
export interface Analysis { tempo:TempoCandidate[]; key:KeyCandidate[] }
export function waveform(pcm:Float32Array,maxBins?:number):Float32Array;
export function analyze(pcm:Float32Array,sampleRate:number):Analysis;

export function fftFactory(n:number):(pcm:Float32Array,offset:number)=>Float64Array;
