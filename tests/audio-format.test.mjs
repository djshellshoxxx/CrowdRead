import test from "node:test";
import assert from "node:assert/strict";
import {inspectAudioHeader as inspect,formatHint,HEADER_LIMIT} from "../src/audio-format.mjs";
const buf=(n)=>new Uint8Array(n);
const put=(b,p,s)=>b.set([...s].map(c=>c.charCodeAt(0)),p);
const view=b=>new DataView(b.buffer);
test("WAV PCM, float, unknown codec and padded chunk",()=>{
 const b=buf(60),v=view(b);put(b,0,"RIFF");put(b,8,"WAVE");put(b,12,"JUNK");v.setUint32(16,1,true);
 put(b,22,"fmt ");v.setUint32(26,16,true);
 for(const [tag,codec] of [[1,"PCM"],[3,"IEEE float"],[17,null]]){v.setUint16(30,tag,true);assert.deepEqual(inspect(b.buffer),{container:"WAV",codec});}
 v.setUint32(16,0xffffffff,true);assert.deepEqual(inspect(b.buffer),{container:"WAV",codec:null});
});
test("WAV extensible GUID, no false subtype",()=>{
 const b=buf(60),v=view(b);put(b,0,"RIFF");put(b,8,"WAVE");put(b,12,"fmt ");v.setUint32(16,40,true);v.setUint16(20,65534,true);v.setUint16(36,22,true);v.setUint16(44,1,true);v.setUint32(48,0x00100000,true);v.setUint32(52,0x800000aa);v.setUint32(56,0x00389b71);
 assert.equal(inspect(b.buffer).codec,"PCM");b[59]=0;assert.equal(inspect(b.buffer).codec,null);
});
test("Ogg distinguishes first-packet codec, not filename or later payload",()=>{
 const b=buf(60);put(b,0,"OggS");b[5]=2;b[26]=1;b[27]=19;put(b,28,"OpusHead");assert.equal(inspect(b.buffer).codec,"Opus");
 b[28]=1;put(b,29,"vorbis");assert.equal(inspect(b.buffer).codec,"Vorbis");b[27]=1;assert.equal(inspect(b.buffer).codec,null);
 b[27]=19;b[5]=3;assert.equal(inspect(b.buffer).codec,null);
});
test("FLAC and optional containers, unknown codec stays unknown",()=>{
 for(const [sig,offset,container,codec] of [["fLaC",0,"FLAC","FLAC"],["ftyp",4,"ISO BMFF",null]]){const b=buf(16);put(b,offset,sig);assert.deepEqual(inspect(b.buffer),{container,codec});}
 const b=buf(12);put(b,0,"FORM");put(b,8,"AIFF");assert.equal(inspect(b.buffer).container,"AIFF");
});
test("MP3 needs two valid frame headers; ID3 size bounded",()=>{
 for(const p of [0,10]){const b=buf(900);if(p){put(b,0,"ID3");b[3]=4;}b.set([255,251,144,0],p);assert.notEqual(inspect(b.buffer).codec,"MP3");b.set([255,251,144,0],p+417);assert.equal(inspect(b.buffer).codec,"MP3");}
 const b=buf(10);put(b,0,"ID3");b[3]=4;b.fill(127,6);assert.equal(inspect(b.buffer).container,"ID3-tagged");b[6]=255;assert.equal(inspect(b.buffer).codec,null);
});
test("prefix truncation and randomized inputs never read out of bounds",()=>{
 let x=123;for(let i=0;i<400;i++){const b=buf(i%70);for(let j=0;j<b.length;j++){x=(Math.imul(x,1664525)+1013904223)>>>0;b[j]=x>>>24;}assert.doesNotThrow(()=>formatHint(inspect(b.buffer)));}
 const b=buf(HEADER_LIMIT+20);put(b,HEADER_LIMIT,"fLaC");assert.equal(inspect(b.buffer).container,null);
 assert.throws(()=>inspect(null),TypeError);
});
