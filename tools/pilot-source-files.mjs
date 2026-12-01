import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const MAX_AUDIO=2*1024**3;
export async function fingerprint(path,limit){
  const f=await open(path,constants.O_RDONLY|(constants.O_NONBLOCK??0));
  try{
    const before=await f.stat({bigint:true});
    if(!before.isFile()||before.size<=0n||before.size>BigInt(limit))throw Error('Invalid file');
    const size=Number(before.size),buf=Buffer.alloc(1024*1024),hash=createHash('sha256');
    let offset=0;
    while(offset<size){const {bytesRead}=await f.read(buf,0,Math.min(buf.length,size-offset),offset);if(!bytesRead)throw Error('Short read');hash.update(buf.subarray(0,bytesRead));offset+=bytesRead;}
    const after=await f.stat({bigint:true});
    if(before.size!==after.size||before.mtimeNs!==after.mtimeNs||before.ctimeNs!==after.ctimeNs)throw Error('File changed');
    return {sha256:hash.digest('hex'),byteLength:size};
  }finally{await f.close();}
}
export async function verifySourceFiles(hashes,mapping,baseDir){
  if(!Array.isArray(hashes)||!hashes.length||hashes.length>300||!hashes.every(validHash)||new Set(hashes).size!==hashes.length)throw Error('Invalid source hashes');
  const expected=new Set(hashes);
  if(!mapping||typeof mapping!=='object'||Array.isArray(mapping)||Object.entries(mapping).some(([k,v])=>!expected.has(k)||typeof v!=='string'||!v.trim()||v.length>4096||v.includes('\0')))throw Error('Invalid source mapping');
  const rows=[];
  for(const [index,h] of hashes.entries()){
    if(!Object.hasOwn(mapping,h)){rows.push({index,status:'unmapped'});continue;}
    try{const receipt=await fingerprint(resolve(baseDir,mapping[h]),MAX_AUDIO);rows.push({index,status:receipt.sha256===h?'verified':'mismatch',byteLength:receipt.byteLength});}
    catch{rows.push({index,status:'unreadable'});}
  }
  const verified=rows.filter(r=>r.status==='verified').length;
  return {schemaVersion:1,kind:'pilot-source-byte-verification',verified,total:rows.length,allVerified:verified===rows.length,rows,limitation:'Exact encoded bytes only; not evidence of license, audio decodability, annotation independence or empirical qualification.'};
}
export async function readJson(path,limit){
  const f=await open(path,constants.O_RDONLY|(constants.O_NONBLOCK??0));
  try{const s=await f.stat();if(!s.isFile()||s.size<=0||s.size>limit)throw Error('Invalid JSON input');const b=Buffer.alloc(s.size);let offset=0;while(offset<b.length){const {bytesRead}=await f.read(b,offset,b.length-offset,offset);if(!bytesRead)throw Error('Short read');offset+=bytesRead;}if((await f.stat()).size!==s.size)throw Error('File changed');return {value:JSON.parse(b.toString('utf8')),sha256:createHash('sha256').update(b).digest('hex')};}finally{await f.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    if(process.argv.length!==4)throw Error('Usage');
    const [, , manifestPath,mappingPath]=process.argv;
    const m=await readJson(manifestPath,64*1024**2),p=await readJson(mappingPath,2*1024**2);
    const report=await verifySourceFiles(m.value.tracks?.map(t=>t.sha256),p.value,dirname(resolve(mappingPath)));
    console.log(JSON.stringify({...report,manifestSha256:m.sha256},null,2));
    if(!report.allVerified)process.exitCode=2;
  }catch{console.error('Invalid source verification inputs; see usage in docs/VALIDATION.md');process.exitCode=1;}
}
