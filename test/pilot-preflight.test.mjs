import {test} from "node:test";
import assert from "node:assert/strict";
import {pilotPreflight} from "../tools/pilot-preflight.mjs";

const styles=["liquid","neurofunk","jump-up","jungle","other-dnb"];
const challenges=["fake-drop","halftime","tempo-change"];
function fixture(){
  return {schemaVersion:1,referenceRevision:"fixture",modelCommit:"a".repeat(40),corpusKind:"real-audio",
    tracks:Array.from({length:30},(_,i)=>({sha256:i.toString(16).padStart(64,"0"),recordingFamily:"family-"+i,
      artistGroups:["artist-"+i],genre:"DnB",rights:"fabricated fixture only",annotationRevision:"fixture",
      split:i<10?"dev":"test",durationSec:30,analysisSampleRateHz:22050,annotators:["a","b"],
      labelStatus:i===10?"no-drop":"drops",drops:i===10?[]:[5],
      pilot:{subgenre:styles[i%5],challenges:i>=10&&i<13?[challenges[i-10]]:[],
        completeStructureRevision:i<10?"fixture-structure":null}}))};
}
test("pilot preflight reports declared cohort readiness, never empirical qualification",()=>{
  const m=fixture(),r=pilotPreflight(m);
  assert.equal(r.declaredReady,true);
  assert.equal(r.empiricalQualification,false);
  assert.equal(r.counts.tracks,30);
  assert.equal(r.counts.knownTest,20);
  assert.equal(r.counts.testNoDrop,1);
  assert.equal(r.counts.completeStructures,10);
  assert.deepEqual(r.blockers,[]);
  assert(!JSON.stringify(r).includes("artist-"));
  assert(!JSON.stringify(r).includes("fixture-structure"));
  assert.equal(pilotPreflight({...m,corpusKind:"synthetic"}).declaredReady,false);
});
test("missing negatives, challenges, coverage and structures remain visible",()=>{
  const m=fixture();m.tracks[10].labelStatus="unknown";m.tracks[10].drops=[];
  m.tracks[0].pilot.completeStructureRevision=null;
  const r=pilotPreflight(m);
  assert.equal(r.counts.unknownTest,1);
  assert(r.blockers.includes("no-known-test-negative"));
  assert(r.blockers.includes("missing-known-test-fake-drop"));
  assert(r.blockers.includes("fewer-than-10-declared-complete-structures"));
  assert.equal(r.declaredReady,false);
  m.tracks.pop();assert(pilotPreflight(m).blockers.includes("fewer-than-30-tracks"));
});
test("existing evaluator rejects leakage and malformed labels; pilot rejects malformed metadata",()=>{
  const m=fixture();m.tracks[10].artistGroups=m.tracks[0].artistGroups;
  assert.throws(()=>pilotPreflight(m),/split leakage/);
  m.tracks[10].artistGroups=["artist-10"];m.tracks[10].pilot.challenges=["fake-drop","fake-drop"];
  assert.throws(()=>pilotPreflight(m),/pilot metadata/);
  m.tracks[10].pilot.challenges=[];m.tracks[10].pilot.subgenre="house";
  assert.throws(()=>pilotPreflight(m),/pilot metadata/);
  m.tracks[10].pilot.subgenre="liquid";m.tracks[10].annotators=["a"];
  assert.throws(()=>pilotPreflight(m),/two distinct/);
});
