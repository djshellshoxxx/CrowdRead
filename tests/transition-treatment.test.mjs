import test from "node:test";
import assert from "node:assert/strict";
import {normalizeTreatments,defaultTreatment,treatmentFor,replaceTreatment} from "../src/transition-treatment.mjs";
const plan={spans:[{id:"occ-1",overlap:0},{id:"occ-2",overlap:2},{id:"occ-3",overlap:4}]};
test("settings are pair-specific, copied and ordered",()=>{
 const t=defaultTreatment();t.decks[0].low=-12;
 let list=replaceTreatment(plan,[],"occ-2","occ-3",t);
 list=replaceTreatment(plan,list,"occ-1","occ-2",defaultTreatment());
 t.decks[0].low=6;
 assert.equal(list[0].a,"occ-1");assert.equal(treatmentFor(list,"occ-2","occ-3").decks[0].low,-12);
 const read=treatmentFor(list,"occ-2","occ-3");read.decks[0].low=0;
 assert.equal(treatmentFor(list,"occ-2","occ-3").decks[0].low,-12);
 assert.deepEqual(treatmentFor(list,"occ-3","occ-1"),defaultTreatment());
});
test("cut, removal and reversed adjacency prune only obsolete pairs",()=>{
 let entries=replaceTreatment(plan,[],"occ-1","occ-2",defaultTreatment());
 entries=replaceTreatment(plan,entries,"occ-2","occ-3",defaultTreatment());
 const cut={spans:[plan.spans[0],{...plan.spans[1],overlap:0},plan.spans[2]]};
 assert.throws(()=>normalizeTreatments(cut,entries));
 assert.deepEqual(normalizeTreatments(cut,entries,{prune:true}),[entries[1]]);
 assert.deepEqual(normalizeTreatments({spans:[plan.spans[2],plan.spans[1]]},entries,{prune:true}),[]);
 assert.deepEqual(normalizeTreatments({spans:[]},entries,{prune:true}),[]);
});
test("rejects bad or duplicate entries and nonfinite gains",()=>{
 const t=defaultTreatment(),entry={a:"occ-1",b:"occ-2",treatment:t};
 for(const bad of [null,[entry,entry],[{...entry,a:"occ-999"}],[{...entry,treatment:{curve:"linear",decks:[{...t.decks[0],gain:NaN},t.decks[1]]}}]])assert.throws(()=>normalizeTreatments(plan,bad));
});
