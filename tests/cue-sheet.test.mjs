import test from "node:test";
import assert from "node:assert/strict";
import {buildSetPlan} from "../src/set-plan.mjs";
import {renderCueSheet} from "../src/cue-sheet.mjs";
const asset={name:"<img src=x onerror=alert(1)> & private.wav",sourceHash:"secret-hash",overview:{duration:6,frames:[{start:0,end:6,rmsDbfs:-20,peak:.5,centroidHz:500,bands:[.5,.3,.2]}]}};
const assets=new Map([["secret-asset",asset]]);
const first={id:"private-occurrence",assetId:"secret-asset",cueIn:1,cueOut:5,rate:2,overlap:0,locked:false};
const second={...first,id:"second",cueIn:0,cueOut:6,rate:1,overlap:1,locked:true};
const plan=buildSetPlan(assets,[first,second]);
test("cue sheet reproduces planned source and set timing with anonymous repeated aliases",()=>{
 const html=renderCueSheet(plan);
 assert.ok(html.includes("2 occurrences · 7 s total · 1 s overlapping"));
 assert.equal(html.split("<td>Track 1</td>").length,3);
 assert.ok(html.includes("<td>1</td><td>7</td><td>0</td><td>6</td><td>1</td><td>1</td><td>Yes</td>"));
 assert.ok(html.includes("BPM, key, drop markers, and notes are unavailable"));
 for(const value of ["private.wav","secret-asset","private-occurrence","secret-hash","<script"])assert.ok(!html.includes(value));
});
test("explicit label inclusion is escaped and build identity is bounded",()=>{
 const html=renderCueSheet(plan,{includeNames:true,buildRevision:"a".repeat(40)});
 assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt; &amp; private.wav"));
 assert.ok(!html.includes("<img"));assert.ok(!html.includes("secret-hash"));
 assert.ok(html.includes("a".repeat(40)));assert.ok(html.includes("default-src 'none'"));
 assert.ok(renderCueSheet(plan,{buildRevision:"<script>"}).includes("Unavailable (unbound build)"));
});
test("rejects empty plans, nonfinite timing and nonboolean disclosure",()=>{
 for(const invalid of [null,{spans:[]},{...plan,duration:NaN}])assert.throws(()=>renderCueSheet(invalid),RangeError);
 assert.throws(()=>renderCueSheet(plan,{includeNames:"yes"}),RangeError);
});
