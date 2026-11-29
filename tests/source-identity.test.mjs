import test from "node:test";
import assert from "node:assert/strict";
import {sourceHash,verifySourceBytes,validSourceHash} from "../src/source-identity.mjs";
const bytes=s=>new TextEncoder().encode(s).buffer;
test("SHA-256 known vector and one-byte mismatch",async()=>{
 const hash=await sourceHash(bytes("abc"));
 assert.equal(hash,"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
 assert.equal(await verifySourceBytes(bytes("abc"),hash),true);
 await assert.rejects(verifySourceBytes(bytes("abd"),hash),/does not match/);
 assert.equal(await verifySourceBytes(bytes("abd"),undefined),false);
});
test("reject invalid hash and invalid input",async()=>{
 for(const h of ["",null,123,"a".repeat(63),"A".repeat(64),"g".repeat(64)])assert.equal(validSourceHash(h),false);
 await assert.rejects(verifySourceBytes(bytes("abc"),"bad"),/Invalid expected/);
 await assert.rejects(sourceHash(new ArrayBuffer(0)),/Invalid source/);
});
