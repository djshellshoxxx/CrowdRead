import {closeSync,constants,fstatSync,openSync,readSync,statSync} from "node:fs";
import {createHash} from "node:crypto";
import {evaluateAnnotatorAgreement} from "./annotator-agreement.mjs";
const MAX=64*1024*1024;
function read(path){
  if(!statSync(path).isFile())throw Error("Nonregular agreement input");
  const fd=openSync(path,constants.O_RDONLY|(constants.O_NONBLOCK??0));
  try{
    const info=fstatSync(fd);
    if(!info.isFile()||info.size<1||info.size>MAX)throw Error("Invalid agreement input size");
    const bytes=Buffer.alloc(info.size);let offset=0;
    while(offset<bytes.length){const n=readSync(fd,bytes,offset,bytes.length-offset,null);if(!n)throw Error("Agreement input changed during read");offset+=n;}
    if(readSync(fd,Buffer.alloc(1),0,1,null))throw Error("Agreement input changed during read");
    return bytes;
  }finally{closeSync(fd);}
}
try{
  const [flag,expected,path,...rest]=process.argv.slice(2);
  if(flag!=="--manifest-sha256"||!expected||!/^[a-f0-9]{64}$/.test(expected)||!path||path.startsWith("--")||rest.length)throw Error("Usage: node tools/evaluate-agreement.mjs --manifest-sha256 HEX manifest.json");
  let bytes;try{bytes=read(path);}catch{throw Error("Agreement input unreadable, nonregular, changed or exceeds byte budget");}
  const digest=createHash("sha256").update(bytes).digest("hex");
  if(digest!==expected)throw Error("Frozen agreement manifest SHA-256 mismatch");
  let input;try{input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{throw Error("Invalid agreement input JSON");}
  const report=evaluateAnnotatorAgreement(input);
  console.log(JSON.stringify({...report,inputReceipt:{manifestSha256:digest,manifestByteLength:bytes.length,limitation:"Byte fingerprint only, not a timestamp or proof of independent annotation."}},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
