import { PARAMS, structure } from "./structure.mjs";
import type { StructureFrame, StructureResult } from "./structure.mjs";
const el=<T extends HTMLElement>(id:string)=>{const node=document.getElementById(id);if(!node)throw Error("Missing "+id);return node as T;};
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
const button=(label:string,action:()=>void)=>{const b=make("button",label);b.type="button";b.addEventListener("click",action);return b;};
const row=(values:string[])=>{const r=make("tr");for(const v of values)r.append(make("td",v));return r;};
const fmt=(n:number|null)=>n===null?"unknown":n.toFixed(2);
declare const __CROWDREAD_BUILD_REVISION__: string|null;
export function createStructurePanel(){
 const canvas=el<HTMLCanvasElement>("structure-chart"),time=el<HTMLInputElement>("structure-time"),readout=el("structure-readout"),status=el("structure-status"),dropRows=el("structure-drops"),segmentRows=el("structure-segments"),add=el<HTMLButtonElement>("structure-add"),resetBtn=el<HTMLButtonElement>("structure-reset"),save=el<HTMLButtonElement>("structure-export"),settingBox=el("structure-settings");
 let frames:StructureFrame[]=[],channel=0,result:StructureResult|null=null;
 let source:{sha256:string|null;analysisSampleRateHz:number}|null=null;
 const manual=new Set<number>(),excluded=new Set<number>(),controls:Record<string,HTMLInputElement>={};
 for(const [key,def] of Object.entries(PARAMS)){const label=make("label",def.label);const input=make("input");input.type="number";input.min=String(def.min);input.max=String(def.max);input.step=String(def.step);input.value=String(def.value);input.id="structure-param-"+key;label.htmlFor=input.id;label.append(input);settingBox.append(label);controls[key]=input;input.addEventListener("change",refresh);}
 const options=()=>({...Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.valueAsNumber])),manualDrops:[...manual],excludedDrops:[...excluded]});
 function draw(){
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(120,canvas.clientWidth),h=Math.max(120,canvas.clientHeight);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  const theme=getComputedStyle(canvas);const color=(name:string,fallback:string)=>theme.getPropertyValue(name).trim()||fallback;
  const bg=color("--bg","#0E1116"),edge=color("--edge","#2A303A"),muted=color("--muted","#8A929E"),text=color("--text","#E6E8EC"),accent=color("--accent","#E8532A"),teal=color("--teal","#4FB6C4"),warn=color("--gold",color("--warn","#F2C14E"));
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);const l=44,r=14,t=25,b=h-28,pw=w-l-r,ph=b-t,duration=frames.at(-1)?.end??0,x=(s:number)=>l+s/Math.max(duration,1e-9)*pw,y=(v:number)=>b-v*ph;
  ctx.strokeStyle=edge;ctx.fillStyle=muted;ctx.textAlign="right";ctx.font="11px ui-monospace,monospace";
  for(let j=0;j<=4;j++){const v=j/4;ctx.beginPath();ctx.moveTo(l,y(v));ctx.lineTo(w-r,y(v));ctx.stroke();ctx.fillText(v.toFixed(2),l-5,y(v)+3);}
  ctx.textAlign="center";if(duration)for(let i=0;i<=4;i++){const s=duration*i/4;ctx.fillText(s.toFixed(duration<20?1:0)+"s",x(s),h-9);}
  if(!result){ctx.fillText("No structure analysis",w/2,(t+b)/2);return;}
  ctx.save();ctx.beginPath();ctx.rect(l,0,pw,b);ctx.clip();
  for(const [i,s] of result.segments.entries()){ctx.fillStyle=s.label==="drop"?accent:s.label==="build"?teal:s.label==="unknown"?muted:edge;ctx.globalAlpha=s.label==="drop"||s.label==="build"?.15:.10;ctx.fillRect(x(s.start),t,x(s.end)-x(s.start),ph);ctx.globalAlpha=1;ctx.fillStyle=text;ctx.textAlign="left";if(x(s.end)-x(s.start)>50)ctx.fillText(s.label,x(s.start)+3,15);if(i){ctx.strokeStyle=edge;ctx.beginPath();ctx.moveTo(x(s.start),t);ctx.lineTo(x(s.start),b);ctx.stroke();}}
  for(const [key,col,dash] of [["tension",accent,[]],["intensity",teal,[6,4]],["novelty",muted,[2,4]]] as const){ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=2;ctx.setLineDash([...dash]);ctx.beginPath();let connected=false;for(const p of result.curve){const v=p[key];if(v===null){connected=false;continue;}const xx=x((p.start+p.end)/2),yy=y(v);if(connected)ctx.lineTo(xx,yy);else{ctx.moveTo(xx,yy);connected=true;}ctx.fillRect(xx-1,yy-1,2,2);}ctx.stroke();}
  ctx.setLineDash([]);ctx.strokeStyle=warn;ctx.lineWidth=2;
  for(const p of result.curve){if(p.release===null||p.release<=0)continue;const xx=x(p.start);ctx.beginPath();ctx.moveTo(xx,y(0));ctx.lineTo(xx,y(p.release));ctx.stroke();}
  ctx.strokeStyle=text;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(time.valueAsNumber),t);ctx.lineTo(x(time.valueAsNumber),b);ctx.stroke();ctx.restore();
 }
 function read(){if(!result){readout.textContent="—";return;}const i=Math.min(frames.length-1,Math.max(0,Math.floor(time.valueAsNumber))),f=frames[i],p=result.curve[i];const segment=result.segments.find(s=>s.start<=f.start&&s.end>f.start);readout.textContent=f.start.toFixed(1)+"s | "+(segment?.label??"unknown")+" | tension "+fmt(p.tension)+" | release "+fmt(p.release)+" | intensity "+fmt(p.intensity)+" | novelty "+fmt(p.novelty)+" | build drive "+fmt(p.drive)+" | flux "+fmt(f.flux)+" | onsets/s "+fmt(f.onsetsPerSec);}
 function seek(sec:number){time.value=String(Math.floor(sec));const studio=el<HTMLInputElement>("visual-time");studio.value=String(Math.min(sec,Number(studio.max)));studio.dispatchEvent(new Event("input",{bubbles:true}));read();draw();}
 function refresh(){dropRows.replaceChildren();segmentRows.replaceChildren();if(!frames.length){result=null;status.textContent="Load audio to analyse structure.";save.disabled=true;read();draw();return;}try{result=structure(frames,options());}catch(e){result=null;status.textContent=e instanceof Error?e.message:"Invalid model parameter";save.disabled=true;read();draw();return;}
  status.textContent=result.segments.length+" tentative sections · "+result.drops.length+" release markers · rhythm channel "+(channel+1)+" · unvalidated model";
  for(const d of result.drops){const evidence=d.evidence?"Level Δ "+d.evidence.levelDelta.toFixed(2)+"; bass Δ "+d.evidence.bassDelta.toFixed(2)+"; onset Δ "+d.evidence.onsetDelta.toFixed(2):"Manual DJ edit";const tr=row([d.timeSec.toFixed(1)+" s",d.source,evidence]);const cell=make("td");cell.append(button("Seek",()=>seek(d.timeSec)),button("Exclude",()=>{excluded.add(d.timeSec);manual.delete(d.timeSec);refresh();}));tr.append(cell);dropRows.append(tr);}
  for(const sec of [...excluded].sort((a,b)=>a-b)){const tr=row([sec.toFixed(1)+" s","excluded","Manual exclusion"]);const cell=make("td");cell.append(button("Restore",()=>{excluded.delete(sec);refresh();}));tr.append(cell);dropRows.append(tr);}
  for(const s of result.segments)segmentRows.append(row([s.start.toFixed(1)+"–"+s.end.toFixed(1)+" s",s.label,s.source]));
  save.disabled=false;read();draw();
 }
 time.addEventListener("input",()=>{read();draw();});
 add.addEventListener("click",()=>{if(!frames.length)return;const i=Math.min(frames.length-1,Math.max(0,Math.floor(time.valueAsNumber)));manual.add(i);excluded.delete(i);refresh();});
 resetBtn.addEventListener("click",()=>{manual.clear();excluded.clear();for(const [k,d] of Object.entries(PARAMS))controls[k].value=String(d.value);refresh();});
 save.addEventListener("click",()=>{if(!result)return;const data={schemaVersion:2,buildRevision:__CROWDREAD_BUILD_REVISION__,rhythmChannel:channel,manualDrops:[...manual],excludedDrops:[...excluded],features:frames,...result,source:source?{...source,durationSec:frames.at(-1)?.end??0}:null,defaultBaseline:{kind:"automatic-default-settings-no-manual-edits",...structure(frames)}};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=make("a");a.href=url;a.download="crowdread-structure.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(draw).observe(canvas);else window.addEventListener("resize",draw);
 window.addEventListener("crowdread:theme",draw);
 draw();
 return {reset(){frames=[];result=null;source=null;manual.clear();excluded.clear();time.value="0";time.max="0";time.disabled=true;add.disabled=true;resetBtn.disabled=true;refresh();},setFeatures(value:StructureFrame[],rhythmChannel:number,identity:{sha256:string|null;analysisSampleRateHz:number}){frames=value;channel=rhythmChannel;source={...identity};manual.clear();excluded.clear();time.max=String(Math.max(0,frames.length-1));time.value="0";time.disabled=false;add.disabled=false;resetBtn.disabled=false;refresh();}};
}
