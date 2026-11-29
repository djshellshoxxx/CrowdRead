import type {Overview} from "../visual-lab/metrics.mjs";
export interface TechniqueEvent {id:string;type:string;start:number;end:number;status:"candidate"|"confirmed"|"rejected";source:"manual"|"signal";evidence:string}
export const TYPES:Record<string,{label:string;weight:number;help:string}>;
export const DEFAULTS:{window:number;budget:number;recovery:number;sensitivity:number;includeCandidates:boolean};
export function detectRepeats(pcm:Float32Array,sr:number):TechniqueEvent[];
export function detectCandidates(overview:Overview,repeats?:TechniqueEvent[]):TechniqueEvent[];
export function validateEvents(duration:number,events:TechniqueEvent[]):TechniqueEvent[];
export function model(duration:number,events:TechniqueEvent[],options?:Partial<typeof DEFAULTS>&{weights?:Record<string,number>}):{modelVersion:string;settings:typeof DEFAULTS&{weights:Record<string,number>};summary:{type:string;count:number;perMinute:number;coverage:number;medianSpacing:number|null}[];curve:{time:number;counts:Record<string,number>;variety:number;reviewTypes:string[];supportive:number|null;sensitive:number|null}[];overlaps:{start:number;end:number;mcId:string;vocalId:string}[];modeledCount:number};
