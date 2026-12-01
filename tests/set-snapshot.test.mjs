import test from "node:test";
import assert from "node:assert/strict";
import {encodeSetSnapshot,decodeSetSnapshot,SNAPSHOT_MAX_BYTES} from "../src/set-snapshot.mjs";
const plan={duration:17,overlapSec:3,spans:[
 {assetId:"secret-id",name:"private.wav",sourceHash:"secret-hash",frames:[{secret:1}],cueIn:2,cueOut:12,rate:1,overlap:0,start:0,end:10},
 {assetId:"secret-id",name:"private.wav",cueIn:4,cueOut:24,rate:2,overlap:3,start:7,end:17}
]};
test("allowlist, repeat alias and source vs set times",()=>{
 const text=encodeSetSnapshot(plan),v=decodeSetSnapshot(text);
 assert.doesNotMatch(text,/secret|private|frames|sourceHash|assetId/);
 assert.deepEqual(v.occurrences.map(x=>x.track),[1,1]);
 assert.deepEqual(v.occurrences[1],{track:1,cueIn:4,cueOut:24,rate:2,overlap:3,start:7,end:17});
});
test("reject malformed, oversized, extra and inconsistent fields",()=>{
 for(const t of ["", "{}", " ".repeat(SNAPSHOT_MAX_BYTES+1)])assert.throws(()=>decodeSetSnapshot(t));
 for(const mutate of [v=>v.schemaVersion=2,v=>v.extra="private",v=>v.occurrences[0].name="private",v=>v.occurrences[0].track=2,v=>v.occurrences[0].overlap=1,v=>v.occurrences[1].start=6,v=>v.occurrences[1].end=18,v=>v.occurrences[1].rate=0,v=>v.durationSec=18,v=>v.overlapSec=4,v=>v.occurrences[1].cueOut=1201]){
  const v=decodeSetSnapshot(encodeSetSnapshot(plan));mutate(v);assert.throws(()=>decodeSetSnapshot(JSON.stringify(v)));
 }
});
test("three-way overlap rejected",()=>{
 const v=decodeSetSnapshot(encodeSetSnapshot(plan));v.occurrences.push({track:2,cueIn:0,cueOut:20,rate:1,overlap:8,start:9,end:29});v.durationSec=29;v.overlapSec=11;
 assert.throws(()=>decodeSetSnapshot(JSON.stringify(v)));
});
test("50 rows and deterministic aliasing over varied legal timing",()=>{
 for(let run=0;run<100;run++){
  const spans=[];let end=0,total=0;
  for(let i=0;i<50;i++){const overlap=i?1:0,rate=.5+((run+i)%16)/10,cueIn=i/10,cueOut=cueIn+10,start=end-overlap;end=start+(cueOut-cueIn)/rate;total+=overlap;spans.push({assetId:"private-"+i%7,cueIn,cueOut,rate,overlap,start,end});}
  const p={spans,duration:end,overlapSec:total},text=encodeSetSnapshot(p),v=decodeSetSnapshot(text);
  assert.equal(v.occurrences.length,50);assert.equal(v.occurrences[49].track,1);assert.equal(text,encodeSetSnapshot(p));
 }
});
