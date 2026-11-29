import test from "node:test";
import assert from "node:assert/strict";
import {buildSetPlan} from "../src/set-plan.mjs";
import {transitionBands} from "../src/transition-bands.mjs";
import {analyzePCM} from "../visual-lab/metrics.mjs";
const bass=[1,0,0],mid=[0,1,0],high=[0,0,1];
const frame=(bands=bass,rmsDbfs=-20,peak=.2)=>({bands,rmsDbfs,peak,centroidHz:bands?100:null});
const silence=()=>frame(null,null,0);
function asset(name,frames){return {name,overview:{duration:frames.length,frames:frames.map((f,i)=>({...f,start:i,end:i+1}))}};}
function plan(a,b,opts={}){return buildSetPlan(new Map([["a",a],["b",b]]),[
 {id:"a1",assetId:"a",cueIn:0,cueOut:a.overview.duration,rate:1,overlap:0,locked:false,...opts.a},
 {id:"b1",assetId:"b",cueIn:0,cueOut:b.overview.duration,rate:1,overlap:1,locked:false,...opts.b}
]);}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test("shared power is level aware, not normalized shape alone",()=>{
 const a=asset("A",[frame(),frame()]),b=asset("B",[frame(bass,-40),frame()]);
 const x=transitionBands(plan(a,b))[0];near(x.coverage,1);near(x.bands[0].sourceADbfs,-20);near(x.bands[0].sourceBDbfs,-40);near(x.bands[0].sharedDbfs,-40);near(x.bands[0].sharedFraction,2*.0001/.0101);
 assert.equal(x.bands[1].sharedFraction,null);
});
test("complementary and alternating bands do not imply simultaneous competition",()=>{
 const a=asset("A",[frame(),frame(bass),frame(high)]),b=asset("B",[frame(high),frame(bass),frame()]);
 const x=transitionBands(plan(a,b,{b:{overlap:2}}))[0];assert.equal(x.bands[0].sharedDbfs,null);assert.equal(x.bands[0].sharedFraction,0);assert.equal(x.bands[2].sharedFraction,0);
});
test("mapped fractional trims, rates and half-open cuts use actual intersection duration",()=>{
 const a=asset("A",[frame(),frame(mid),frame(high),frame()]),b=asset("B",[frame(),frame(high),frame(mid),frame()]);
 const x=transitionBands(plan(a,b,{a:{cueIn:.5,cueOut:3,rate:2},b:{cueIn:.5,rate:1,overlap:.75}}))[0];
 near(x.duration,.75);near(x.knownSeconds,.75); // A mid for .25s, high for .5s; B bass for .5s, high for .25s.
 near(x.bands[2].sharedDbfs,10*Math.log10(.01/3));near(x.bands[2].peakSetSec,1.125);assert.equal(x.bands[0].sharedDbfs,null);
});
test("silence is known zero; nonzero audio missing bands is unknown",()=>{
 const a=asset("A",[frame(),silence(),frame(null,-20)]),b=asset("B",[frame(),frame(),frame()]);
 const x=transitionBands(plan(a,b,{b:{overlap:2}}))[0];near(x.coverage,.5);near(x.knownSeconds,1);assert.equal(x.bands[0].sourceADbfs,null);assert.equal(x.bands[0].sharedFraction,0);
 const y=transitionBands(plan(a,b))[0];assert.equal(y.coverage,0);assert.equal(y.bands,null);
});
test("no overlap, both silent, and invalid imported levels remain distinct",()=>{
 const a=asset("A",[silence(),silence()]),b=asset("B",[silence(),silence()]);
 assert.equal(transitionBands(plan(a,b,{b:{overlap:0}}))[0].coverage,null);
 const x=transitionBands(plan(a,b))[0];assert.equal(x.coverage,1);assert.equal(x.bands[0].sharedFraction,null);
 const c=asset("C",[frame(),frame(bass,10000)]);assert.equal(transitionBands(plan(c,b))[0].bands,null);
});
test("actual PCM band fixtures: low/high, antiphase stereo, level differences",()=>{
 const sr=16000,pcm=(hz,gain)=>Float32Array.from({length:2*sr},(_,i)=>gain*Math.sin(2*Math.PI*hz*i/sr));
 const low=pcm(100,.4),quiet=pcm(100,.04),treble=pcm(3000,.4);
 const a={name:"low",overview:analyzePCM([low,low.map(v=>-v)],sr)},b={name:"quiet",overview:analyzePCM([quiet],sr)},c={name:"high",overview:analyzePCM([treble],sr)};
 const x=transitionBands(plan(a,b))[0],y=transitionBands(plan(a,c))[0];assert.ok(x.bands[0].sharedDbfs>-32&&x.bands[0].sharedDbfs< -30);
 assert.ok(x.bands[0].sharedFraction<.03);assert.ok(y.bands[0].sharedDbfs<x.bands[0].sharedDbfs-20);assert.equal(x.coverage,1);
});
test("deterministic fractional intervals agree with independent brute-force intersections",()=>{
 let state=42;const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
 for(let q=0;q<200;q++){
  const samples=()=>Array.from({length:6},()=>random()<.15?frame(null,-20):frame([bass,mid,high][Math.floor(random()*3)],-10-random()*60));
  const p=plan(asset("A",samples()),asset("B",samples()),{a:{cueIn:random(),rate:.5+random()*1.5},b:{cueIn:random(),rate:.5+random()*1.5,overlap:.1+random()*2}});
  const x=transitionBands(p)[0];let known=0,shared=0;for(const fa of p.spans[0].frames)for(const fb of p.spans[1].frames){
   const dt=Math.max(0,Math.min(fa.end,fb.end,x.end)-Math.max(fa.start,fb.start,x.start));
   if(dt&&fa.bands&&fb.bands){known+=dt;shared+=dt*Math.min(10**(fa.rmsDbfs/10)*fa.bands[0],10**(fb.rmsDbfs/10)*fb.bands[0]);}
  }
  near(x.knownSeconds,known);if(known>0&&shared>0)near(x.bands[0].sharedDbfs,10*Math.log10(shared/known));else if(known>0)assert.equal(x.bands[0].sharedDbfs,null);else assert.equal(x.bands,null);
 }
});
