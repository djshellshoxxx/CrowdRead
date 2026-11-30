export interface DeclaredAudioSize {container:string;channels:number;rate:number;frames:number}
export function declaredAudioSize(bytes:ArrayBuffer):DeclaredAudioSize|null;
export function checkDeclaredBudget(bytes:ArrayBuffer,limits:{outputRate:number;maxSeconds:number;maxChannels:number;maxSamples:number}):void;
