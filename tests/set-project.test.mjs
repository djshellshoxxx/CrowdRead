import test from "node:test";
import assert from "node:assert/strict";
import {encodeSetProject,decodeSetProject,PROJECT_MAX_BYTES,allocateSetId} from "../src/set-project.mjs";
import {buildSetPlan,sourceAt} from "../src/set-plan.mjs";
const asset={id:"asset-1",name:"<local>.wav",overview:{duration:4,frames:[{start:0,end:4,rmsDbfs:-18,peak:.6,centroidHz:500,bands:[.5,.3,.2]}]},audio:"not exported",path:"not exported"};
const assets=new Map([[asset.id,asset]]);
const items=[{id:"occ-2",assetId:asset.id,cueIn:.25,cueOut:3,rate:1.5,overlap:0,locked:true},{id:"occ-3",assetId:asset.id,cueIn:0,cueOut:4,rate:1,overlap:.5,locked:false}];
const saved=()=>encodeSetProject(assets,items);
test("portable project round trips repeated assets, trims, overlaps, rate, locks and source times",()=>{
 const restored=decodeSetProject(saved()),original=buildSetPlan(assets,items);
 assert.equal(restored.assets.size,1);assert.deepEqual(restored.items,items);
 assert.deepEqual(restored.plan,original);assert.deepEqual(sourceAt(restored.plan,1.5),sourceAt(original,1.5));
 assert.equal(restored.serial,3);assert.equal(restored.assets.get(asset.id).imported,true);
 assert.equal(encodeSetProject(restored.assets,restored.items),saved());
 assert.ok(!saved().includes("not exported"));assert.ok(!saved().includes('"audio"'));
});
test("rejects bad schema, IDs, missing/unused assets, duplicate occurrences, malformed features",()=>{
 for(const mutate of [
  x=>x.schemaVersion=2,x=>x.featureVersion="unknown",x=>x.kind="crowdread-set-planning-report",
  x=>x.assets.push(x.assets[0]),x=>x.assets=[],x=>x.occurrences=[],
  x=>x.occurrences[0].id='occ-1"]',x=>x.occurrences[0].assetId="asset-9",
  x=>x.occurrences[1].id=x.occurrences[0].id,x=>x.occurrences[1].overlap=4,
  x=>x.assets[0].overview.frames[0].bands=[1,1,1],x=>x.assets[0].overview.frames[0].end=3,
  x=>x.occurrences[0].locked="true",x=>x.occurrences[0].rate=null]){
  const data=JSON.parse(saved());mutate(data);assert.throws(()=>decodeSetProject(JSON.stringify(data)));
 }
 assert.throws(()=>decodeSetProject("not json"));assert.throws(()=>decodeSetProject(" ".repeat(PROJECT_MAX_BYTES+1)));
});
test("imports only allowed fields, leaves caller inputs intact and handles empty project",()=>{
 const data=JSON.parse(saved());data.assets[0].unknown="drop";data.assets[0].overview.frames[0].extra="drop";data.occurrences[0].extra="drop";
 const restored=decodeSetProject(JSON.stringify(data));
 assert.equal(encodeSetProject(restored.assets,restored.items),saved());
 assert.equal(assets.get(asset.id).audio,"not exported");
 assert.equal(decodeSetProject(encodeSetProject(new Map(),[])).plan.duration,0);
});
test("bounded deterministic mutation sweep rejects invalid time/rate values without changing reference",()=>{
 let s=7;const baseline=saved();
 for(let n=0;n<150;n++){s=(Math.imul(s,1664525)+1013904223)>>>0;const raw=JSON.parse(baseline);raw.occurrences[n%2][["cueIn","cueOut","rate","overlap"][n%4]]=100+(s%1000);assert.throws(()=>decodeSetProject(JSON.stringify(raw)));}
 assert.equal(saved(),baseline);
});

test("identifier allocation wraps and skips occupied IDs after hostile maximum serial import",()=>{
 const raw=JSON.parse(saved());raw.occurrences[1].id="occ-999999999";const restored=decodeSetProject(JSON.stringify(raw));
 assert.equal(restored.serial,999999999);
 assert.deepEqual(allocateSetId("occ",restored.serial,new Set(["occ-1","occ-2","occ-999999999"])),{id:"occ-3",serial:3});
 assert.throws(()=>allocateSetId("occ",Infinity,new Set()));
});

test("schema 3 preserves exact source identities without trusting imported measurements",()=>{
 const h="a".repeat(64),identified=new Map([[asset.id,{...asset,sourceHash:h}]]);
 const text=encodeSetProject(identified,items),raw=JSON.parse(text);
 assert.equal(raw.schemaVersion,3);
 const restored=decodeSetProject(text);
 assert.equal(restored.assets.get(asset.id).sourceHash,h);
 assert.equal(restored.assets.get(asset.id).imported,true);
 assert.equal(encodeSetProject(restored.assets,restored.items),text);
 for(const bad of [null,123,"a".repeat(63),"g".repeat(64)]){raw.assets[0].sourceHash=bad;assert.throws(()=>decodeSetProject(JSON.stringify(raw)),/Invalid source SHA-256/);}
 assert.equal(JSON.parse(saved()).schemaVersion,1);
});

test("schema 4 persists ordered pair treatments and source identity, but not audition audio or offset",()=>{
 const h="b".repeat(64),identified=new Map([[asset.id,{...asset,sourceHash:h}]]),treatment={curve:"equal-power",decks:[{gain:-3,low:-24,mid:0,high:2},{gain:1,low:0,mid:-4,high:6}],audio:"discard",offset:1};
 const text=encodeSetProject(identified,items,[{a:"occ-2",b:"occ-3",treatment}]),raw=JSON.parse(text),restored=decodeSetProject(text);
 assert.equal(raw.schemaVersion,4);assert.equal(restored.assets.get(asset.id).sourceHash,h);
 assert.equal(restored.treatments[0].treatment.curve,"equal-power");assert.equal(restored.treatments[0].treatment.decks[0].low,-24);
 assert.ok(!text.includes("discard"));assert.equal(encodeSetProject(restored.assets,restored.items,restored.treatments),text);
 assert.deepEqual(decodeSetProject(saved()).treatments,[]);
 for(const mutate of [x=>delete x.treatments,x=>x.treatments.push(x.treatments[0]),x=>x.treatments[0].a="occ-3",x=>x.occurrences[1].overlap=0,x=>x.treatments[0].treatment.decks[0].gain=7,x=>x.treatments[0].treatment.curve="unknown"]){
  const bad=JSON.parse(text);mutate(bad);assert.throws(()=>decodeSetProject(JSON.stringify(bad)));
 }
});
