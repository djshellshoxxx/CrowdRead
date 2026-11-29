export function validSourceHash(value:unknown):value is string;
export function sourceHash(bytes:ArrayBuffer):Promise<string|null>;
export function verifySourceBytes(bytes:ArrayBuffer,expected?:string|null):Promise<boolean>;
