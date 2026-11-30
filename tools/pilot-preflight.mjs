import {evaluateDrops} from "./drop-evaluation.mjs";

const styles=["liquid","neurofunk","jump-up","jungle","other-dnb"];
const challenges=["fake-drop","halftime","tempo-change"];
const revision=x=>typeof x==="string"&&x.trim().length>0&&x.length<=512;

// Preflight only: never receives predictions, files, identities or actual audio.
// This reports declared readiness, not verified legal rights or human independence.
export function pilotPreflight(manifest){
  if(!Array.isArray(manifest?.tracks)||manifest.tracks.length>300)throw Error("Pilot requires at most 300 manifest rows");
  const evaluated=evaluateDrops(manifest,[]);
  const counts={tracks:manifest.tracks.length,train:0,dev:0,test:0,knownTest:0,unknownTest:0,
    testPositive:0,testNoDrop:0,completeStructures:0,
    subgenres:Object.fromEntries(styles.map(x=>[x,0])),
    knownTestSubgenres:Object.fromEntries(styles.map(x=>[x,0])),
    knownTestChallenges:Object.fromEntries(challenges.map(x=>[x,0])),
    knownTestClusters:evaluated.uncertainty.clusters};
  for(const t of manifest.tracks){
    const p=t.pilot;
    if(!p||!styles.includes(p.subgenre)||!Array.isArray(p.challenges)||
       p.challenges.length>challenges.length||!p.challenges.every(x=>challenges.includes(x))||
       new Set(p.challenges).size!==p.challenges.length||
       !(p.completeStructureRevision===null||revision(p.completeStructureRevision)))
      throw Error("Invalid pilot metadata");
    counts[t.split]++;counts.subgenres[p.subgenre]++;
    if(p.completeStructureRevision!==null)counts.completeStructures++;
    if(t.split!=="test")continue;
    if(t.labelStatus==="unknown"){counts.unknownTest++;continue;}
    counts.knownTest++;counts.knownTestSubgenres[p.subgenre]++;
    if(t.labelStatus==="drops")counts.testPositive++;else counts.testNoDrop++;
    for(const x of p.challenges)counts.knownTestChallenges[x]++;
  }
  const blockers=[];
  if(manifest.corpusKind!=="real-audio")blockers.push("not-declared-real-audio");
  if(counts.tracks<30)blockers.push("fewer-than-30-tracks");
  if(counts.knownTest<10)blockers.push("fewer-than-10-known-test-tracks");
  if(counts.knownTestClusters<10)blockers.push("fewer-than-10-known-test-clusters");
  if(!counts.testPositive)blockers.push("no-known-test-positive");
  if(!counts.testNoDrop)blockers.push("no-known-test-negative");
  if(counts.completeStructures<10)blockers.push("fewer-than-10-declared-complete-structures");
  for(const x of styles)if(!counts.subgenres[x])blockers.push("missing-subgenre-"+x);
  for(const x of challenges)if(!counts.knownTestChallenges[x])blockers.push("missing-known-test-"+x);
  return {schemaVersion:1,kind:"dnb-pilot-declaration-preflight",declaredReady:!blockers.length,
    empiricalQualification:false,counts,blockers,limitations:[
      "Readiness checks manifest declarations only; verify source bytes, rights, independence, full structure records and grouping locally before freezing.",
      "Thresholds are pilot planning minima, not sample-size justification or validation targets. Unknown labels are retained. No predictions or audience observations were scored."
    ]};
}
