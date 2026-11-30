import type { Overview } from "../visual-lab/metrics.mjs";
export function createVisuals():{reset():void;setWave(peaks:Float32Array):void;setOverview(overview:Overview,name:string,hash:string|null):void;setMedia(file:File,buffer:AudioBuffer):void};
