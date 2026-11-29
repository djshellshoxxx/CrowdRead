// Exact encoded-file identity; never an acoustic fingerprint.
export function validSourceHash(value){return typeof value==="string"&&/^[0-9a-f]{64}$/.test(value);}
export async function sourceHash(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<1||bytes.byteLength>128*1024*1024)throw new RangeError("Invalid source byte length");
 if(!globalThis.crypto?.subtle)return null;
 const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function verifySourceBytes(bytes,expected){
 if(expected===undefined||expected===null)return false;
 if(!validSourceHash(expected))throw new RangeError("Invalid expected source hash");
 const actual=await sourceHash(bytes);
 if(actual===null)throw new Error("Source identity cannot be verified in this browser context");
 if(actual!==expected)throw new Error("Selected file SHA-256 does not match planned source");
 return true;
}
