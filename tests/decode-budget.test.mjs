import test from "node:test";
import assert from "node:assert/strict";
import {declaredAudioSize,checkDeclaredBudget} from "../src/decode-budget.mjs";
import {decodeDeck} from "../src/audition.mjs";
const budget={outputRate:22050,maxSeconds:720,maxChannels:8,maxSamples:48e6};
function wav(channels=2,rate=8000,frames=8){
 const n=frames*channels*2,b=new ArrayBuffer(44+n),v=new DataView(b);
 for(const [p,s] of [[0,"RIFF"],[8,"WAVE"],[12,"fmt "],[36,"data"]])for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i));
 v.setUint32(4,36+n,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);v.setUint32(40,n,true);return b;
}
function flac(rate,channels,frames){
 const b=new ArrayBuffer(42),v=new DataView(b);v.setUint32(0,0x664c6143);v.setUint8(4,128);v.setUint16(6,34);
 v.setUint16(18,rate>>4);v.setUint8(20,((rate&15)<<4)|((channels-1)<<1)|1);
 v.setUint8(21,0x70|Math.floor(frames/4294967296));v.setUint32(22,frames%4294967296);return b;
}
test("PCM WAV declared frames, channels, resampled budget",()=>{
 const b=wav();assert.deepEqual(declaredAudioSize(b),{container:"WAV",channels:2,rate:8000,frames:8});
 checkDeclaredBudget(b,budget);
 assert.throws(()=>checkDeclaredBudget(wav(9),budget),/pre-decode/);
 assert.throws(()=>checkDeclaredBudget(b,{...budget,maxSamples:10}),/pre-decode/);
});
test("FLAC STREAMINFO 36-bit sample count, zero unknown, duration cap",()=>{
 const b=flac(48000,2,48000*721);assert.equal(declaredAudioSize(b).frames,48000*721);
 assert.throws(()=>checkDeclaredBudget(b,budget),/pre-decode/);
 assert.equal(declaredAudioSize(flac(48000,2,2**35+17)).frames,2**35+17);
 assert.equal(declaredAudioSize(flac(48000,2,0)),null);
 checkDeclaredBudget(flac(48000,2,48000*720),budget);
});
test("audition rejects declared excess before native decoder or hash",async()=>{
 const b=flac(48000,2,48000*600);
 await assert.rejects(decodeDeck({size:b.byteLength,arrayBuffer:async()=>b},600,48e6),/pre-decode/);
 const c=flac(48000,3,48000);
 await assert.rejects(decodeDeck({size:c.byteLength,arrayBuffer:async()=>c},1,48e6),/pre-decode/);
});
test("truncated, inconsistent and unknown headers fall through safely",()=>{
 const b=wav();new DataView(b).setUint32(40,0xffffffff,true);assert.equal(declaredAudioSize(b),null);
 const c=wav();new DataView(c).setUint16(32,1,true);assert.equal(declaredAudioSize(c),null);
 for(const fixture of [wav(),flac(48000,2,48000)])for(let i=0;i<fixture.byteLength;i++)assert.doesNotThrow(()=>checkDeclaredBudget(fixture.slice(0,i),budget));
 let x=7;for(let i=0;i<500;i++){const bytes=new Uint8Array(i%90);for(let j=0;j<bytes.length;j++){x=(Math.imul(x,1664525)+1013904223)>>>0;bytes[j]=x>>>24;}assert.doesNotThrow(()=>checkDeclaredBudget(bytes.buffer,budget));}
});
