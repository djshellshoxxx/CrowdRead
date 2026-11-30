import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifySourceFiles} from '../tools/pilot-source-files.mjs';
const digest = s=>createHash('sha256').update(s).digest('hex');
test('verifies exact bytes, reports missing, mismatched and unreadable without paths',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'cr-source-'));
  try{
    await writeFile(join(dir,'correct'),'audio A');await writeFile(join(dir,'wrong'),'changed');await mkdir(join(dir,'directory'));
    const hashes=['audio A','audio B','audio C','audio D'].map(digest);
    const report=await verifySourceFiles(hashes,{[hashes[0]]:'correct',[hashes[1]]:'wrong',[hashes[3]]:'directory'},dir);
    assert.deepEqual(report.rows.map(r=>r.status),['verified','mismatch','unmapped','unreadable']);
    assert.equal(report.allVerified,false);assert.equal(report.verified,1);assert(!JSON.stringify(report).includes(dir));assert(!JSON.stringify(report).includes('correct'));
    const good=await verifySourceFiles([hashes[0]],{[hashes[0]]:'correct'},dir);assert.equal(good.allVerified,true);assert.equal(good.rows[0].byteLength,7);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('rejects malformed mappings, duplicate hashes and unexpected sources',async()=>{
  const h=digest('a');await assert.rejects(verifySourceFiles([h,h],{},'.'),/hash/);
  await assert.rejects(verifySourceFiles([h],{[digest('b')]:'x'},'.'),/mapping/);
  await assert.rejects(verifySourceFiles([h],{[h]:null},'.'),/mapping/);
  await assert.rejects(verifySourceFiles([],{},'.'),/hash/);
});
test('CLI binds manifest bytes and distinguishes missing evidence from invalid input',async()=>{
  const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
  const dir=await mkdtemp(join(tmpdir(),'cr-source-cli-'));
  try{
    const h=digest('fixture'),manifest=join(dir,'manifest.json'),mapping=join(dir,'map.json');
    const raw=JSON.stringify({tracks:[{sha256:h}]})+'\n';
    await writeFile(manifest,raw);await writeFile(join(dir,'a'),'fixture');await writeFile(mapping,JSON.stringify({[h]:'a'}));
    const cli=fileURLToPath(new URL('../tools/pilot-source-files.mjs',import.meta.url));
    const run=()=>spawnSync(process.execPath,[cli,manifest,mapping],{encoding:'utf8'});
    const ok=run();assert.equal(ok.status,0,ok.stderr);assert.equal(JSON.parse(ok.stdout).manifestSha256,digest(raw));assert(!ok.stdout.includes(dir));
    await writeFile(mapping,'{}');const missing=run();assert.equal(missing.status,2);assert.equal(JSON.parse(missing.stdout).rows[0].status,'unmapped');
    await writeFile(mapping,'bad');const invalid=run();assert.equal(invalid.status,1);assert.equal(invalid.stdout,'');assert(!invalid.stderr.includes(dir));
  }finally{await rm(dir,{recursive:true,force:true});}
});
