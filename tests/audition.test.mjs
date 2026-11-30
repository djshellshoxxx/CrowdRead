import test from "node:test";import assert from "node:assert/strict";
import {auditionWindow,gains,measure,sharedAttenuation,encodeWav,validateTreatment,neutral,RATE,deckRenderDuration,END_ROUNDING_SECONDS} from "../src/audition.mjs";
const a={start:0,end:50,cueIn:10,cueOut:60,rate:1},b={start:10,end:70,cueIn:0,cueOut:120,rate:2};
test("bounded rate-mapped overlap and offset",()=>{const w=auditionWindow(a,b,5);assert.equal(w.seconds,30);assert.deepEqual(w.sources,[{from:25,until:55,rate:1},{from:10,until:70,rate:2}]);assert.equal(auditionWindow(a,b,35).seconds,5);assert.throws(()=>auditionWindow(a,b,40));});
test("linear and equal-power fades",()=>{assert.deepEqual(gains(.25,"linear"),[.75,.25]);const [x,y]=gains(.5,"equal-power");assert.ok(Math.abs(x*x+y*y-1)<1e-12);assert.throws(()=>gains(NaN,"linear"));});
test("sample peak detects actual over-full-scale samples independently of phase",()=>{const m=measure([[1.2,0],[-1.2,1]]);assert.equal(m.peak,1.2);assert.equal(m.overFullScaleSamples,2);assert.equal(m.samples,4);assert.throws(()=>measure([[NaN]]));assert.equal(measure([[0]]).peakDbfs,null);});
test("both variants share attenuation; no boost",()=>{assert.equal(sharedAttenuation(.2,.3),1);assert.equal(sharedAttenuation(2,1),.25);assert.throws(()=>sharedAttenuation(NaN));});
test("WAV interleaves and preserves signed channels",()=>{const v=new DataView(encodeWav([[1,0],[-1,.5]],.5));assert.equal(v.getUint32(24,true),RATE);assert.equal(v.getUint32(40,true),8);assert.equal(v.getInt16(44,true),16384);assert.equal(v.getInt16(46,true),-16384);assert.throws(()=>encodeWav([[2],[0]],1));});
test("treatment bounds and 200 deterministic window/fade cases",()=>{assert.throws(()=>validateTreatment({curve:"linear",decks:[neutral(),{...neutral(),low:7}]}));let x=1;for(let i=0;i<200;i++){x=(Math.imul(1664525,x)+1013904223)>>>0;const offset=x/2**32*39.9,w=auditionWindow(a,b,offset);assert.ok(w.seconds>0&&w.seconds<=30);assert.ok(w.sources.every((s,i)=>s.until<=[a,b][i].cueOut+1e-6));assert.ok(Math.abs(gains(offset/40,"linear").reduce((s,v)=>s+v)-1)<1e-12);}});

test("cross-rate native decoder endpoint rounding remains bounded",()=>{
 for(const duration of [4.032018140589569,4.000045351473923]){
  const decoded=duration-1/RATE;
  assert.equal(deckRenderDuration(decoded,duration-1,duration,1,1),decoded-(duration-1));
  assert.throws(()=>deckRenderDuration(duration-.001,duration-1,duration,1,1),/shorter/);
  assert.throws(()=>deckRenderDuration(decoded,decoded,duration,1/RATE,1),/shorter/);
 }
 assert.equal(deckRenderDuration(4,1,3,1,2),2);
 assert.equal(deckRenderDuration(4,1,2,2,1),1);
 assert.throws(()=>deckRenderDuration(4,3,4+END_ROUNDING_SECONDS+1e-6,1,1),/shorter/);
 assert.throws(()=>deckRenderDuration(4,NaN,4,1,1));
});
