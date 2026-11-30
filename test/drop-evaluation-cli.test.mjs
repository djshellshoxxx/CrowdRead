import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, writeFileSync, rmSync, truncateSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
const digest = s => createHash("sha256").update(s).digest("hex");
const cli = fileURLToPath(new URL("../tools/evaluate-drops.mjs",import.meta.url));
test("CLI receipts bind exact manifest and evidence bytes and enforce freeze",()=>{
  const dir=mkdtempSync(join(tmpdir(),"cr-eval-"));
  try {
    const m=join(dir,"private-manifest.json"), e=join(dir,"private-export.json");
    const track={sha256:"b".repeat(64),recordingFamily:"r",artistGroups:["a"],
      genre:"DnB",rights:"synthetic fixture",annotationRevision:"v1",split:"test",
      durationSec:20,analysisSampleRateHz:22050,labelStatus:"drops",drops:[5],
      annotators:["x","y"]};
    const manifest={schemaVersion:1,referenceRevision:"v1",modelCommit:"a".repeat(40),
      corpusKind:"synthetic",tracks:[track]};
    const data={schemaVersion:2,source:{sha256:track.sha256,durationSec:20,analysisSampleRateHz:22050},
      defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:[{timeSec:5,source:"candidate"}]}};
    const raw=JSON.stringify(manifest), ev=JSON.stringify(data);
    writeFileSync(m,raw); writeFileSync(e,ev);
    const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:"utf8"});
    const ok=run("--manifest-sha256",digest(raw),m,e);
    assert.equal(ok.status,0,ok.stderr);
    const report=JSON.parse(ok.stdout);
    assert.equal(report.overall.metrics[0].tp,1);
    assert.deepEqual(report.inputReceipt.evidence,[{sourceSha256:track.sha256,exportSha256:digest(ev),byteLength:Buffer.byteLength(ev)}]);
    assert.equal(report.inputReceipt.manifestSha256,digest(raw));
    assert.equal(report.inputReceipt.matchedExpectedManifest,true);
    assert(!ok.stdout.includes(dir));
    const unfrozen=run(m,e); assert.equal(unfrozen.status,0,unfrozen.stderr);
    assert.equal(JSON.parse(unfrozen.stdout).inputReceipt.matchedExpectedManifest,null);
    writeFileSync(m,raw+"\n");
    assert.match(run("--manifest-sha256",digest(raw),m,e).stderr,/mismatch/);
    assert.match(run("--manifest-sha256","invalid",m,e).stderr,/digest/);
    const real=JSON.stringify({...manifest,corpusKind:"real-audio"});
    writeFileSync(m,real);
    assert.match(run(m,e).stderr,/preregistered/);
    // Deliberately only a synthetic fixture declaring real-audio: no empirical claim.
    assert.match(run("--manifest-sha256",digest(real),m,e).stderr,/build revision/);
    writeFileSync(e,JSON.stringify({...data,buildRevision:"c".repeat(40)}));
    assert.match(run("--manifest-sha256",digest(real),m,e).stderr,/build revision/);
    const pinned=JSON.stringify({...data,buildRevision:manifest.modelCommit});
    writeFileSync(e,pinned);
    const frozen=run("--manifest-sha256",digest(real),m,e);
    assert.equal(frozen.status,0,frozen.stderr);
    assert.deepEqual(JSON.parse(frozen.stdout).buildProvenance,{matchingExports:1,unpinnedSyntheticExports:0});
    writeFileSync(e,pinned+"\n");
    const changed=run("--manifest-sha256",digest(real),m,e);
    assert.equal(changed.status,0,changed.stderr);
    assert.equal(JSON.parse(changed.stdout).inputReceipt.evidence[0].exportSha256,digest(pinned+"\n"));
    assert.match(run("--manifest-sha256",digest(real),m,e,e).stderr,/duplicate|bundle/);
    truncateSync(e,64*1024*1024+1);
    assert.match(run("--manifest-sha256",digest(real),m,e).stderr,/byte budget/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test("frozen CLI evaluates only automatic default structure partitions",()=>{
  const dir=mkdtempSync(join(tmpdir(),"cr-full-structure-"));
  try{
    const m=join(dir,"manifest.json"),e=join(dir,"export.json");
    const track={sha256:"b".repeat(64),recordingFamily:"r",artistGroups:["a"],genre:"DnB",rights:"synthetic",annotationRevision:"v1",split:"test",durationSec:10,analysisSampleRateHz:22050,labelStatus:"drops",drops:[4],annotators:["x","y"],referenceStructure:{revision:"s1",annotators:["x","y"],segments:[{start:0,end:4,label:"intro"},{start:4,end:10,label:"drop"}]}};
    const manifest={schemaVersion:1,referenceRevision:"v1",modelCommit:"a".repeat(40),corpusKind:"synthetic",tracks:[track]};
    const data={schemaVersion:2,source:{sha256:track.sha256,durationSec:10,analysisSampleRateHz:22050},segments:track.referenceStructure.segments,defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",drops:[{timeSec:4,source:"candidate"}],segments:[{start:0,end:5,label:"intro",source:"candidate"},{start:5,end:10,label:"drop",source:"candidate"}]}};
    const raw=JSON.stringify(manifest);writeFileSync(m,raw);writeFileSync(e,JSON.stringify(data));
    const run=()=>spawnSync(process.execPath,[cli,"--manifest-sha256",digest(raw),m,e],{encoding:"utf8"});
    const ok=run();assert.equal(ok.status,0,ok.stderr);const z=JSON.parse(ok.stdout);assert.equal(z.overall.metrics[0].tp,1);assert.equal(z.structure.accuracy,.9);assert.equal(z.structure.boundaries.metrics[2].tp,1);assert(!ok.stdout.includes(dir));
    data.defaultBaseline.segments[0].source="manual";writeFileSync(e,JSON.stringify(data));assert.match(run().stderr,/partition/);
    delete data.defaultBaseline.segments;writeFileSync(e,JSON.stringify(data));const missing=run();assert.equal(missing.status,0,missing.stderr);assert.equal(JSON.parse(missing.stdout).structure.scoredTracks,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
