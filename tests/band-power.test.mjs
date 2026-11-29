import test from "node:test";
import assert from "node:assert/strict";
import {analyzePCM} from "../visual-lab/metrics.mjs";
import {buildSetPlan} from "../src/set-plan.mjs";
import {encodeSetProject,decodeSetProject} from "../src/set-project.mjs";
import {transitionBands} from "../src/transition-bands.mjs";
const tone=(sr,hz,amp=0.5,secs=1)=>Float32Array.from({length:Math.round(sr*secs)},(_,i)=>amp*Math.sin(2*Math.PI*hz*i/sr));
const overview=(sr,hz)=>analyzePCM([tone(sr,hz)],sr);
const make=(a,b)=>{const assets=new Map([["asset-1",{id:"asset-1",name:"A",overview:a}],["asset-2",{id:"asset-2",name:"B",overview:b}]]);const items=[{id:"occ-3",assetId:"asset-1",cueIn:0,cueOut:a.duration,rate:1,overlap:0,locked:false},{id:"occ-4",assetId:"asset-2",cueIn:0,cueOut:b.duration,rate:1,overlap:.5,locked:false}];return {assets,items,plan:buildSetPlan(assets,items)}};
test("Hann normalized powers retain antiphase stereo and expected gain",()=>{
 for(const sr of [8000,16000,44100,48000,96000]){
  const x=tone(sr,100),a=analyzePCM([x,x.map(v=>-v)],sr);
  assert.equal(a.bandProfile.frames.length,4);
  for(const f of a.bandProfile.frames){assert.ok(Math.abs(f.powers[0]-.125)<.0005);assert.ok(f.powers[1]+f.powers[2]<.0005);}
 }
});
test("quiet, DC, Nyquist metadata, short tails and silence",()=>{
 const sr=8000,a=analyzePCM([new Float32Array(8100)],sr);
 assert.equal(a.bandProfile.upperHz,4000);assert.deepEqual(a.bandProfile.frames[0].powers,[0,0,0]);assert.equal(a.bandProfile.frames.at(-1).powers,null);
 const quiet=analyzePCM([tone(sr,100,.005)],sr).bandProfile.frames[0].powers[0];assert.ok(Math.abs(quiet-.0000125)<1e-7);
 assert.ok(analyzePCM([new Float32Array(sr).fill(.5)],sr).bandProfile.frames[0].powers[0]<1e-5);
});
test("quarter-second alternating tones show lower overlap than simultaneous ones",()=>{
 const sr=16000,x=tone(sr,100),y=x.slice(),z=x.slice();
 // A is active on third quarter, B on second quarter of their overlap.
 x.fill(0,0,sr/2);x.fill(0,3*sr/4);y.fill(0,0,sr/4);y.fill(0,sr/2);z.fill(0,sr/4);
 const a=analyzePCM([x],sr),b=analyzePCM([y],sr),c=analyzePCM([z],sr);
 const alt=transitionBands(make(a,b).plan)[0],same=transitionBands(make(a,c).plan)[0];
 assert.equal(alt.method,"hann-band-power-v1");assert.equal(alt.bands[0].sharedFraction,0);assert.ok(same.bands[0].sharedFraction>.99);
});
test("different Nyquist ceilings abstain for high band only",()=>{
 const t=transitionBands(make(overview(8000,100),overview(16000,100)).plan)[0];assert.equal(t.bands[2],null);assert.ok(t.bands[0].sharedFraction>.99);assert.equal(t.coverage,1);
});
test("v2 round trip retains profile, rejects tampered evidence and reads legacy v1",()=>{
 const {assets,items,plan}=make(overview(16000,100),overview(16000,1000));
 const encoded=encodeSetProject(assets,items),raw=JSON.parse(encoded);
 assert.equal(raw.schemaVersion,2);assert.deepEqual(decodeSetProject(encoded).plan,plan);
 for(const mutate of [p=>p.frames[0].powers=[1,-1,1],p=>p.frames[0].end=.4,p=>p.upperHz=0,p=>p.version="unknown"]){
  const corrupt=JSON.parse(encoded);mutate(corrupt.assets[0].overview.bandProfile);assert.throws(()=>decodeSetProject(JSON.stringify(corrupt)));
 }
 for(const a of raw.assets)delete a.overview.bandProfile;
 raw.schemaVersion=1;raw.featureVersion="source-overview-v1";
 const legacy=decodeSetProject(JSON.stringify(raw));assert.equal(transitionBands(legacy.plan)[0].method,"rms-share-proxy-v1");
});
