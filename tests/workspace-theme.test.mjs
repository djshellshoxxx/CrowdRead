import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/workspace.css",import.meta.url),"utf8");
const luminance=hex=>{
  const c=hex.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*c[0]+.7152*c[1]+.0722*c[2];
};
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
for(const name of ["dark","light","contrast","color-safe"])test(name+" theme tokens meet contrast thresholds",()=>{
  const block=css.match(new RegExp('data-theme="'+name+'"\\]\\s*\\{([^}]+)\\}'))?.[1];
  assert.ok(block,"theme must have a token block");
  const t=Object.fromEntries([...block.matchAll(/--([a-z-]+):\s*(#[a-f0-9]{6})/gi)].map(x=>[x[1],x[2]]));
  for(const surface of ["panel","bg"]){
    for(const fg of ["text","muted","accent","aqua","gold","violet","coral"])assert.ok(ratio(t[fg],t[surface])>=4.5,fg+" on "+surface);
    assert.ok(ratio(t.edge,t[surface])>=3,"control edge");
  }
  assert.ok(ratio(t.ink,t.aqua)>=4.5,"primary button text");
  for(const fg of ["aqua","gold","violet","coral","text"])assert.ok(ratio(t[fg],t.plot)>=3,fg+" on chart");
});
