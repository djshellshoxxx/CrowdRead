import {test} from "node:test";
import assert from "node:assert/strict";
import {evaluateStructure} from "../tools/structure-evaluation.mjs";
const fixture=()=>({manifest:{tracks:[{sha256:"a",split:"test",durationSec:10,referenceStructure:{revision:"r",annotators:["a","b"],segments:[{start:0,end:4,label:"intro"},{start:4,end:10,label:"drop"}]}},{sha256:"b",split:"test",durationSec:10,referenceStructure:{revision:"r",annotators:["a","b"],segments:[{start:0,end:10,label:"unknown"}]}},{sha256:"c",split:"test",durationSec:10}]},exports:[{source:{sha256:"a",durationSec:10},defaultBaseline:{segments:[{start:0,end:5,label:"intro",source:"candidate"},{start:5,end:8,label:"drop",source:"candidate"},{start:8,end:10,label:"unknown",source:"candidate"}]}}]});
test("scores exact duration, unknown predictions and one-to-one boundaries",()=>{const f=fixture(),z=evaluateStructure(f.manifest,f.exports);assert.equal(z.correctSeconds,7);assert.equal(z.predictedKnownSeconds,8);assert.equal(z.accuracy,.7);assert.equal(z.boundaries.metrics[2].tp,1);assert.equal(z.boundaries.metrics[2].fp,1);assert.equal(z.boundaries.metrics[0].tp,0);assert.equal(z.boundaries.excludedUncertainTracks,1);assert.equal(z.referenceUncertainSeconds,10);assert.equal(z.missingReferenceTracks,1);assert.equal(z.missingEvidenceTracks,1);assert.equal(z.boundaries.metrics[2].medianAbsoluteErrorSec,1);});
test("missing exports do not become zero predictions; partial reference only scores known time",()=>{const f=fixture();f.manifest.tracks[1].referenceStructure.segments=[{start:0,end:3,label:"groove"},{start:3,end:10,label:"ambiguous"}];let z=evaluateStructure(f.manifest,f.exports);assert.equal(z.referenceKnownSeconds,13);assert.equal(z.coverage,10/13);assert.equal(z.accuracyIncludingMissing,7/13);z=evaluateStructure(f.manifest,[]);assert.equal(z.accuracy,null);assert.equal(z.coverage,0);assert.equal(z.boundaries.metrics[2].recallIncludingMissing,0);});
test("rejects gaps, manual predictions and non-independent references",()=>{let f=fixture();f.exports[0].defaultBaseline.segments[1].start=6;assert.throws(()=>evaluateStructure(f.manifest,f.exports),/partition/);f=fixture();f.exports[0].defaultBaseline.segments[0].source="manual";assert.throws(()=>evaluateStructure(f.manifest,f.exports),/partition/);f=fixture();f.manifest.tracks[0].referenceStructure.annotators=["a","a"];assert.throws(()=>evaluateStructure(f.manifest,f.exports),/independent/);});
test("legacy reference and export absence remain explicit",()=>{const f=fixture();delete f.exports[0].defaultBaseline.segments;assert.equal(evaluateStructure(f.manifest,f.exports).scoredTracks,0);for(const t of f.manifest.tracks)delete t.referenceStructure;assert.equal(evaluateStructure(f.manifest,f.exports),null);});

test("random integer partitions agree with a per-second label oracle",()=>{
  let seed=53;const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  const names=["intro","drop","groove","unknown","ambiguous"];
  for(let k=0;k<200;k++){
    const f=fixture(),t=f.manifest.tracks[0],e=f.exports[0];
    const make=(prediction)=>{const a=[];let start=0;while(start<10){const end=Math.min(10,start+1+rnd(4));a.push({start,end,label:names[rnd(names.length)],...(prediction?{source:"candidate"}:{})});start=end;}return a;};
    t.referenceStructure.segments=make(false);e.defaultBaseline.segments=make(true);
    let known=0,correct=0,classified=0;
    for(let s=0;s<10;s++){const a=t.referenceStructure.segments.find(x=>x.start<=s&&s<x.end).label,b=e.defaultBaseline.segments.find(x=>x.start<=s&&s<x.end).label;if(a==="unknown"||a==="ambiguous")continue;known++;if(a===b)correct++;if(b!=="unknown"&&b!=="ambiguous")classified++;}
    const z=evaluateStructure(f.manifest,f.exports);assert.equal(z.referenceKnownSeconds,known);assert.equal(z.correctSeconds,correct);assert.equal(z.predictedKnownSeconds,classified);
  }
});
test("short decoded duration leaves unknown tail instead of stretching labels",()=>{
  const f=fixture();f.exports[0].source.durationSec=9.99;f.exports[0].defaultBaseline.segments=[{start:0,end:9.99,label:"drop",source:"candidate"}];
  const z=evaluateStructure(f.manifest,f.exports);assert(Math.abs(z.predictedKnownSeconds-9.99)<1e-9);assert(Math.abs(z.correctSeconds-5.99)<1e-9);
  assert.equal(z.boundaries.metrics[2].fp,0);
});

test("structure musical boundaries use variable-tempo adjudicated coordinates and meter",()=>{
  const f=fixture(),a=f.manifest.tracks[0];
  a.referenceBeatGrid={kind:"independent-adjudicated",beatsPerBar:3,anchors:[{timeSec:0,beat:-2},{timeSec:4,beat:2},{timeSec:10,beat:14}]};
  const z=evaluateStructure(f.manifest,f.exports),m=z.boundaries.musical;
  assert.equal(m.eligibleTracks,1);assert.equal(m.scoredTracks,1);assert.equal(m.referenceEvents,1);
  assert.equal(m.metrics[0].tp,0);assert.equal(m.metrics[1].tp,0);
  assert.equal(m.metrics[2].tp,1);assert.equal(m.metrics[2].fp,1);
  assert.equal(m.metrics[2].medianAbsoluteError,2/3);
  assert.equal(z.boundaries.metrics[2].tp,1);
  a.referenceBeatGrid.beatsPerBar=1;assert.equal(evaluateStructure(f.manifest,f.exports).boundaries.musical.metrics[2].tp,0);
});
test("structure musical boundaries report missing grid and missing evidence separately",()=>{
  const f=fixture(),a=f.manifest.tracks[0];
  assert.equal(evaluateStructure(f.manifest,f.exports).boundaries.musical.metrics,null);
  assert.equal(evaluateStructure(f.manifest,f.exports).boundaries.musical.excludedMissingGridTracks,1);
  a.referenceBeatGrid={kind:"independent-adjudicated",beatsPerBar:4,anchors:[{timeSec:0,beat:0},{timeSec:10,beat:20}]};
  const m=evaluateStructure(f.manifest,[]).boundaries.musical;
  assert.equal(m.missingEvidenceTracks,1);assert.equal(m.metrics[2].recall,null);assert.equal(m.metrics[2].recallIncludingMissing,0);
  a.referenceBeatGrid.anchors[1].timeSec=9;assert.throws(()=>evaluateStructure(f.manifest,f.exports),/cover full source/);
});
