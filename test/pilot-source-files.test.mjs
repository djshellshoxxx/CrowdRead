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
