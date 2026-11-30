import test from "node:test";
import assert from "node:assert/strict";
import {encodeSourcePreview,PREVIEW_RATE,MAX_PREVIEW_FRAMES} from "../src/source-preview.mjs";
const buffer=(channels,rate=PREVIEW_RATE)=>({length:channels[0].length,numberOfChannels:channels.length,sampleRate:rate,getChannelData:i=>channels[i]});
test("compatibility WAV preserves mono/stereo frame count, channel order and timebase",()=>{
 for(const channels of [[Float32Array.of(-1,0,1)],[Float32Array.of(-1,0,1),Float32Array.of(1,0,-1)]]){
  const {bytes,scale}=encodeSourcePreview(buffer(channels)),v=new DataView(bytes),c=channels.length;
  assert.equal(bytes.byteLength,44+3*c*2);assert.equal(scale,1);
  assert.equal(v.getUint32(4,true),bytes.byteLength-8);assert.equal(v.getUint16(22,true),c);
  assert.equal(v.getUint32(24,true),PREVIEW_RATE);assert.equal(v.getUint16(32,true),c*2);
  assert.equal(v.getUint32(40,true),3*c*2);
  for(let i=0;i<3;i++)for(let j=0;j<c;j++)assert.equal(v.getInt16(44+(i*c+j)*2,true),channels[j][i]<0?-32768:channels[j][i]>0?32767:0);
 }
});
test("over-range samples attenuate uniformly without modifying analysis PCM",()=>{
 const c=Float32Array.of(2,-1,.5),{bytes,scale}=encodeSourcePreview(buffer([c])),v=new DataView(bytes);
 assert.equal(scale,.5);assert.equal(v.getInt16(44,true),32767);assert.equal(v.getInt16(46,true),-16384);
 assert.deepEqual(Array.from(c),[2,-1,.5]);
});
test("invalid or excessive preview declarations reject before allocation",()=>{
 for(const b of [buffer([Float32Array.of(NaN)]),buffer([Float32Array.of(0)],48000),buffer([Float32Array.of(0),Float32Array.of(0),Float32Array.of(0)]),{length:MAX_PREVIEW_FRAMES+1,numberOfChannels:2,sampleRate:PREVIEW_RATE,getChannelData(){throw Error("must not read");}}])assert.throws(()=>encodeSourcePreview(b),RangeError);
});
