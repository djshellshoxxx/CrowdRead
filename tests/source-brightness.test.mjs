import test from "node:test";
import assert from "node:assert/strict";
import {sourceBrightness} from "../src/source-brightness.mjs";
const span=(id,start,powers,upper=8000,step=1)=>({id,start,end:start+powers.length*step,bandUpperHz:upper,bandFrames:powers.map((p,i)=>({start:start+i*step,end:start+(i+1)*step,powers:p===null?null:[0,0,p]}))});
const plan=(...spans)=>({spans,duration:Math.max(0,...spans.map(s=>s.end))});
const run=(p,opts={})=>sourceBrightness(p,{referenceId:"r",thresholdDb:3,minSeconds:1,...opts});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test("reference is duration-weighted linear power, not mean dB",()=>{
 const r=run(plan(span("r",0,[.01,.03]),span("a",2,[.08])));
 near(r.reference.dbfs,10*Math.log10(.02));near(r.aboveSeconds,1);
 assert.equal(r.spans[0].contributors[0],"a");
});
test("bright overlapping sources count once, and span joins across source changes",()=>{
 const r=run(plan(span("r",0,[.01,.01]),span("a",2,[.1,.1,.1]),span("b",4,[.1,.1,.1])));
 near(r.aboveSeconds,5);near(r.longestSeconds,5);assert.equal(r.spans.length,1);assert.deepEqual(r.spans[0].contributors,["a","b"]);
});
test("missing or incompatible bandwidth breaks runs; silence is known below threshold",()=>{
 const r=run(plan(span("r",0,[.01]),span("a",1,[.1,null,.1,0,.1]),span("b",5,[.1],12000)));
 near(r.knownSeconds,4);near(r.aboveSeconds,2);near(r.longestSeconds,1);assert.equal(r.spans.length,2);
});
test("legacy and partial or zero references are unavailable",()=>{
 for(const s of [span("r",0,[0]),span("r",0,[.1,null]),{id:"r",start:0,end:1}])assert.equal(run(plan(s)).status,"reference-unavailable");
 assert.throws(()=>run(plan(),{thresholdDb:-1}),RangeError);
});
test("short accents counted but not listed as sustained; fractional mapping and rolling windows",()=>{
 const r=run(plan(span("r",0,[.01]),span("a",1,Array(24).fill(.1),8000,.5)),{minSeconds:2});
 near(r.aboveSeconds,12);near(r.rolling[0].aboveSeconds,10);near(r.rolling[1].observedSeconds,13);
 const short=run(plan(span("r",0,[.01]),span("a",1,[.1,0],8000,.25)));
 near(short.aboveSeconds,.25);assert.equal(short.spans.length,0);
});
test("seeded grid coverage agrees with independent sampled union on 100 sets",()=>{
 let seed=7;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let n=0;n<100;n++){
  const values=()=>Array.from({length:8},()=>[null,0,.01,.1][Math.floor(rand()*4)]);
  const a=values(),b=values(),p=plan(span("r",0,[.01]),span("a",1,a,8000,.25),span("b",2,b,8000,.25));
  const r=run(p);let known=1,above=0;
  for(let k=0;k<12;k++){const active=[...(k<8?[a[k]]:[]),...(k>=4?[b[k-4]]:[])];if(active.every(v=>v!==null)){known+=.25;if(active.some(v=>v===.1))above+=.25;}}
  near(r.knownSeconds,known);near(r.aboveSeconds,above);
 }
});
