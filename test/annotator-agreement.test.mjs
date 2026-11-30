import {test} from "node:test";
import assert from "node:assert/strict";
import {evaluateAnnotatorAgreement} from "../tools/annotator-agreement.mjs";
const seg=(start,end,label)=>({start,end,label});
const rating=(annotator,segments)=>({annotator,revision:"r",segments});
const fixture=()=>({schemaVersion:1,tracks:[{sha256:"a".repeat(64),split:"test",durationSec:10,independentStructureRatings:[rating("a",[seg(0,4,"intro"),seg(4,10,"drop")]),rating("b",[seg(0,6,"intro"),seg(6,10,"drop")])]}]});
function runChecks(assert){
  let f=fixture(),r=evaluateAnnotatorAgreement(f);
  assert(Math.abs(r.observedAgreement-.8)<1e-12);
  assert(Math.abs(r.meanPairKappa-(.8-.48)/(.52))<1e-12);
  assert(r.coverage===1&&r.pairs===1&&r.definedKappaPairs===1);
  f.tracks[0].independentStructureRatings[1].segments=[seg(0,4,"intro"),seg(4,10,"unknown")];
  r=evaluateAnnotatorAgreement(f);assert(r.coverage===.4&&r.observedAgreement===1&&r.meanPairKappa===null);
  f.tracks[0].independentStructureRatings[1].segments=[seg(0,10,"ambiguous")];
  r=evaluateAnnotatorAgreement(f);assert(r.observedAgreement===null&&r.coverage===0);
  f=fixture();f.tracks[0].independentStructureRatings.pop();r=evaluateAnnotatorAgreement(f);assert(r.missingPairTracks===1&&r.pairs===0&&r.coverage===null);
  f=fixture();f.tracks[0].independentStructureRatings[1].annotator="a";let threw=false;try{evaluateAnnotatorAgreement(f)}catch{threw=true}assert(threw);
  f=fixture();f.tracks[0].independentStructureRatings[1].segments[1].start=7;threw=false;try{evaluateAnnotatorAgreement(f)}catch{threw=true}assert(threw);
  let seed=17;const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  for(let k=0;k<200;k++){
    f=fixture();const names=["intro","drop","groove","unknown","ambiguous"];
    const make=()=>{const s=[];let i=0;while(i<10){const end=Math.min(10,i+1+rnd(4));s.push(seg(i,end,names[rnd(names.length)]));i=end;}return s;};
    const p=make(),q=make();f.tracks[0].independentStructureRatings=[rating("a",p),rating("b",q)];
    let common=0,same=0;
    for(let i=0;i<10;i++){const x=p.find(s=>s.start<=i&&s.end>i).label,y=q.find(s=>s.start<=i&&s.end>i).label;if(["unknown","ambiguous"].includes(x)||["unknown","ambiguous"].includes(y))continue;common++;if(x===y)same++;}
    r=evaluateAnnotatorAgreement(f);assert(r.knownPairSeconds===common&&r.agreeSeconds===same);
    f.tracks[0].independentStructureRatings.reverse();const z=evaluateAnnotatorAgreement(f);assert(z.observedAgreement===r.observedAgreement&&(z.meanPairKappa===null?r.meanPairKappa===null:Math.abs(z.meanPairKappa-r.meanPairKappa)<1e-12));
  }
}
test("independent structure agreement, abstentions, validation and 200 randomized oracle comparisons",()=>runChecks(assert));
