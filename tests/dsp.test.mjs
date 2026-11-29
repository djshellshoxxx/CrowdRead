import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze,waveform } from "../src/dsp.js";
function syntheticTests(analyze,waveform,check){
  const sr=22050,click=new Float32Array(sr*12);
  for(let t=.15;t<12;t+=60/174){let start=Math.round(t*sr);for(let j=0;j<220&&start+j<click.length;j++)click[start+j]=Math.exp(-j/35)*Math.sin(j*.7);}
  const silence=analyze(new Float32Array(sr*4),sr);check(silence.tempo.length===0&&silence.key.length===0,"silence abstains");
  const beats=analyze(click,sr);check(beats.tempo.some(x=>Math.abs(x.bpm-174)<1.5),"174 BPM candidate");check(beats.tempo.some(x=>Math.abs(x.bpm-87)<1.5),"87 BPM candidate");
  const chord=new Float32Array(sr*5);for(let i=0;i<chord.length;i++){let t=i/sr;chord[i]=.22*Math.sin(2*Math.PI*261.6256*t)+.13*Math.sin(2*Math.PI*329.6276*t)+.17*Math.sin(2*Math.PI*391.9954*t);}
  const tonal=analyze(chord,sr);check(tonal.key[0]?.label==="C major"&&tonal.key[0]?.camelot==="8B","C major / 8B");check(JSON.stringify(analyze(click,sr))===JSON.stringify(beats),"determinism");
  const bins=waveform(Float32Array.of(-.6,.8,-.2,.4),2);check(Math.abs(bins[0]+.6)<1e-6&&Math.abs(bins[1]-.8)<1e-6&&Math.abs(bins[2]+.2)<1e-6&&Math.abs(bins[3]-.4)<1e-6,"waveform extrema");
  const short=waveform(Float32Array.of(.5),10);check(short.length===2&&short[0]===.5&&short[1]===.5,"short waveform");let rejected=false;try{analyze(Float32Array.of(NaN),sr)}catch{rejected=true;}check(rejected,"invalid PCM rejected");
  return {tempo:beats.tempo,key:tonal.key};
}
test("Phase 0 synthetic reference cases",()=>syntheticTests(analyze,waveform,(ok,name)=>assert.ok(ok,name)));
