import test from "node:test";
import assert from "node:assert/strict";
import {renderedSpectrum,compareRenderedSpectra,FFT_SIZE,BANDS} from "../src/rendered-spectrum.mjs";
import {RATE,MAX_WINDOW} from "../src/audition.mjs";
const tone=(bin,gain=1,n=FFT_SIZE*2)=>Float32Array.from({length:n},(_,i)=>gain*Math.sin(2*Math.PI*bin*i/FFT_SIZE));
const stereo=x=>[x,x];
const near=(a,b,t)=>assert.ok(Math.abs(a-b)<t,a+" vs "+b);
test("Hann-normalized stereo band power agrees with analytic sinusoidal mean square",()=>{
 const x=tone(18,.5),s=renderedSpectrum(stereo(x));
 near(s.aggregate.powers[2],.125,1e-7);
 near(s.aggregate.totalDbfs,10*Math.log10(.125),1e-5);
 assert.equal(s.coverage,1);
 assert.equal(s.aggregate.powers.length,BANDS.length);
});
test("phase-inverted stereo is not silence; one silent channel halves power",()=>{
 const x=tone(1200,.5),s=renderedSpectrum([x,x.map(v=>-v)]),t=renderedSpectrum([x,new Float32Array(x.length)]);
 near(s.aggregate.upperShare,1,1e-7);
 near(s.aggregate.powers[6],.125,1e-7);
 near(t.aggregate.totalDbfs-s.aggregate.totalDbfs,-10*Math.log10(2),1e-7);
});
test("same-shape gain reduction changes absolute power, not upper share",()=>{
 const x=tone(1200,.5),y=x.map(v=>v*.5),c=compareRenderedSpectra(stereo(x),stereo(y));
 near(c.bands[6].delta,-20*Math.log10(2),1e-7);
 near(c.windows[0].upperShareDelta,0,1e-10);
 near(c.windows[0].upperDbDelta,-20*Math.log10(2),1e-7);
});
test("relative upper-band change distinguishes bass from treble",()=>{
 const c=compareRenderedSpectra(stereo(tone(18)),stereo(tone(1200)));
 assert.ok(c.windows[0].upperShareDelta>.99);
 assert.ok(c.windows[0].upperDbDelta>0);
});
test("short, silent, partial and invalid input do not masquerade as complete evidence",()=>{
 const short=renderedSpectrum(stereo(new Float32Array(FFT_SIZE-1)));assert.equal(short.aggregate,null);assert.equal(short.coverage,0);
 const x=new Float32Array(FFT_SIZE*6+17),s=renderedSpectrum(stereo(x));
 assert.equal(s.aggregate.upperShare,null);assert.equal(s.aggregate.totalDbfs,null);
 assert.equal(s.windows.length,2);near(s.coveredSeconds,FFT_SIZE*6/RATE,1e-10);
 assert.equal(compareRenderedSpectra(stereo(x),stereo(x)).windows[0].upperShareDelta,null);
 x[x.length-1]=NaN;assert.throws(()=>renderedSpectrum(stereo(x)));
 assert.throws(()=>compareRenderedSpectra(stereo(tone(20)),stereo(tone(20,1,FFT_SIZE))));
 assert.throws(()=>renderedSpectrum(stereo(new Float32Array(RATE*MAX_WINDOW+1))));
});
test("seeded varied tones conserve power within numerical tolerance",()=>{
 let seed=1234;for(let i=0;i<40;i++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const k=4+seed%4000,gain=.05+(seed%900)/1000;
 const x=tone(k,gain,FFT_SIZE),s=renderedSpectrum(stereo(x));
 near(s.aggregate.powers.reduce((a,b)=>a+b,0),gain*gain/2,1e-6);
 assert.ok(s.aggregate.upperShare>=0&&s.aggregate.upperShare<=1+1e-12);
 }
});
