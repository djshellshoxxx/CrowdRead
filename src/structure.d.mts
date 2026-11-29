import type { Overview, FeatureFrame } from "../visual-lab/metrics.mjs";
export interface RhythmFrame {start:number;end:number;onsetsPerSec:number;flux:number|null}
export type StructureFrame=FeatureFrame & {onsetsPerSec:number;flux:number|null};
export interface StructurePoint {start:number;end:number;tension:number|null;release:number|null;intensity:number|null;novelty:number|null;drive:number|null}
export interface StructureDrop {timeSec:number;source:"candidate"|"manual";strength:number;evidence:{levelDelta:number;bassDelta:number;onsetDelta:number;novelty:number|null}|null}
export interface StructureResult {modelVersion:string;settings:Record<string,number>;drops:StructureDrop[];segments:{start:number;end:number;label:string;source:"candidate"|"manual"}[];curve:StructurePoint[];referenceRmsDbfs:number|null}
export const PARAMS:Record<string,{min:number;max:number;step:number;value:number;label:string}>;
export function extractRhythm(pcm:Float32Array,sampleRate:number):RhythmFrame[];
export function selectRhythmChannel(channels:Float32Array[]):number;
export function joinFeatures(overview:Overview,rhythm:RhythmFrame[]):StructureFrame[];
export function structure(frames:StructureFrame[],options?:Record<string,number|number[]>):StructureResult;
export function compareTension(prediction:(number|null)[],ratings:(number|null)[]):{n:number;pearson:number|null;mae:number|null;coverage:number};
