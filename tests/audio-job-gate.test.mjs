import test from "node:test";
import assert from "node:assert/strict";
import {createAudioJobGate} from "../src/audio-job-gate.mjs";
test("native audio jobs cannot overlap, even while cancelled work settles",async()=>{
 const acquire=createAudioJobGate();let settle;
 const pending=new Promise(resolve=>{settle=resolve;});
 const release=acquire();
 const cancelled=pending.finally(release);
 assert.throws(acquire,/still running/);
 // Cancellation alone does not release the native operation.
 assert.throws(acquire,/still running/);
 settle();await cancelled;
 const next=acquire();release();
 assert.throws(acquire,/still running/);
 next();acquire()();
});
test("native operation rejection releases gate through finally",async()=>{
 const acquire=createAudioJobGate();
 const release=acquire();
 await assert.rejects(Promise.reject(Error("decoder failed")).finally(release),/decoder failed/);
 acquire()();
});
test("independent page gates and repeated release are safe",()=>{
 const a=createAudioJobGate(),b=createAudioJobGate(),one=a(),two=b();
 one();one();const newer=a();one();
 assert.throws(a,/still running/);assert.throws(b,/still running/);
 newer();two();
});
