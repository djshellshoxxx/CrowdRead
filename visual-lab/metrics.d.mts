export interface WaveFrame { start:number;end:number;min:number;max:number }
export interface FeatureFrame {start:number;end:number;rmsDbfs:number|null;peak:number;bands:[number,number,number]|null;centroidHz:number|null}
export interface BandPowerProfile {version:string;upperHz:number;frames:{start:number;end:number;powers:[number,number,number]|null}[]}
export interface Overview {analysisVersion:string;duration:number;sampleRate:number;channelCount:number;rmsDbfs:number|null;peak:number;frames:FeatureFrame[];wave:WaveFrame[];bandProfile:BandPowerProfile}
export function analyzePCM(channels:Float32Array[],sampleRate:number,onProgress?:(progress:number)=>void):Overview;
export function frameAt(frames:FeatureFrame[],time:number):FeatureFrame|null;
export function chartValue(frame:FeatureFrame|null,key:"rms"|"bass"|"brightness"):number|null;
export function peakBuckets(wave:WaveFrame[],duration:number,count:number):({min:number;max:number}|null)[];
