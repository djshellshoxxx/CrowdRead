import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {intakeFromFile,buildDraft} from '../tools/pilot-intake.mjs';
import {verifySourceFiles} from '../tools/pilot-source-files.mjs';

const row={sourcePath:'local.wav',sourceReference:'private rights record',recordingFamily:'f1',artistGroups:['a1'],rights:'operator declaration',split:'test',durationSec:15,analysisSampleRateHz:22050,subgenre:'liquid'};
const input=tracks=>({schemaVersion:1,referenceRevision:'draft',modelCommit:'a'.repeat(40),tracks});

test('intake hashes exact bytes, generates unknown-only manifest, and keeps paths separate',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'crowdread-intake-'));
  try{
    const bytes=Buffer.from('synthetic byte fixture, not a playable recording');
    await writeFile(join(dir,'local.wav'),bytes);
    const file=join(dir,'intake.json');
    await writeFile(file,JSON.stringify(input([row])));
    const out=await intakeFromFile(file),h=createHash('sha256').update(bytes).digest('hex');
    assert.equal(out.manifest.tracks[0].sha256,h);
    assert.equal(out.manifest.tracks[0].labelStatus,'unknown');
    assert.deepEqual(out.manifest.tracks[0].drops,[]);
    assert.deepEqual(out.manifest.tracks[0].annotators,[]);
    assert.equal(out.sourcePaths[h],join(dir,'local.wav'));
    assert.equal(out.sourceReferences[h],row.sourceReference);
    assert.ok(!JSON.stringify(out.manifest).includes('local.wav'));
    assert.equal(out.preflight.declaredReady,false);
    assert.equal(out.empiricalQualification,false);
    assert.equal((await verifySourceFiles([h],out.sourcePaths,dir)).allVerified,true);
    await writeFile(join(dir,'copy.wav'),bytes);
    await writeFile(file,JSON.stringify(input([row,{...row,sourcePath:'copy.wav',recordingFamily:'f2',artistGroups:['a2']}])));
    await assert.rejects(intakeFromFile(file),/duplicate/);
    await writeFile(file,JSON.stringify(input([{...row,sourcePath:'missing.wav'}])));
    await assert.rejects(intakeFromFile(file));
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('metadata rejects label injection, cross-split leakage, invalid style and missing rights before hashing',async()=>{
  let calls=0;
  const inspect=async()=>{calls++;return {sha256:'b'.repeat(64),path:'/private/local.wav'};};
  for(const rows of [[{...row,drops:[1]}],[{...row,rights:''}],[{...row,subgenre:'other'}],[row,{...row,split:'dev'}],[{...row,artistGroups:['a1','a1']}],[{...row,durationSec:0}]]){
    await assert.rejects(buildDraft(input(rows),inspect));
  }
  assert.equal(calls,0);
});
