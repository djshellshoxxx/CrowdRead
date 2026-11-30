import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
test("agreement CLI requires frozen bytes and emits aggregate-only receipts",()=>{
  const dir=mkdtempSync(join(tmpdir(),"crowdread-agreement-"));
  try{
    const path=join(dir,"private.json"),cli=fileURLToPath(new URL("../tools/evaluate-agreement.mjs",import.meta.url));
    const ratings=["private-reviewer-one","private-reviewer-two"].map(annotator=>({annotator,revision:"private-revision",segments:[{start:0,end:2,label:"intro"}]}));
    const raw=JSON.stringify({schemaVersion:1,tracks:[{sha256:"a".repeat(64),durationSec:2,split:"test",independentStructureRatings:ratings}]});
    writeFileSync(path,raw);const digest=createHash("sha256").update(raw).digest("hex");
    const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:"utf8"});
    const ok=run("--manifest-sha256",digest,path);assert.equal(ok.status,0,ok.stderr);
    const r=JSON.parse(ok.stdout);assert.equal(r.observedAgreement,1);assert.equal(r.meanPairKappa,null);assert.equal(r.inputReceipt.manifestSha256,digest);
    assert(!ok.stdout.includes("private-reviewer"));assert(!ok.stdout.includes("private-revision"));assert(!ok.stdout.includes(path));
    assert.equal(run(path).status,1);writeFileSync(path,raw+" ");assert.equal(run("--manifest-sha256",digest,path).status,1);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
