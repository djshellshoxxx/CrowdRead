import {renderCueSheet} from "./cue-sheet.mjs";
import {encodeSetSnapshot,decodeSetSnapshot,SNAPSHOT_MAX_BYTES} from "./set-snapshot.mjs";
import {sourceBrightness} from "./source-brightness.mjs";
import { buildSetPlan, sourceAt, moveOccurrence, removeOccurrence } from "./set-plan.mjs";
import "./set-planner.css";
import {normalizeTreatments,replaceTreatment} from "./transition-treatment.mjs";
import {createAudition} from "./audition-ui.js";
import {transitionBands,BAND_REPORT_VERSION} from "./transition-bands.mjs";
import {encodeSetProject,decodeSetProject,PROJECT_MAX_BYTES,allocateSetId} from "./set-project.mjs";

const themeColors=()=>{const css=getComputedStyle(document.documentElement);return Object.fromEntries(["aqua","violet","gold","coral","accent","text","plot","edge","muted"].map(key=>[key,css.getPropertyValue("--"+key).trim()]));};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const clock=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
const number=t=>Number(t.toFixed(6));
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const modeText={
 timeline:"Planned track occurrences on two lanes; colored rectangles show the actual cue-trimmed, rate-adjusted time ranges. Overlaps remain separate sources.",
 level:"Source RMS dBFS (−90 to 0), aligned to planned set time. Values are not mixed-output loudness; trimming retains source-frame measurements.",
 heatmap:"Source spectral power balance: low, mid and high on each lane. Tempo change remaps time only; pitch shifts, EQ and crossfade gains are not rendered.",
 table:"Planned start/end, source cues, playback rate, overlap and track identity. All times are seconds except formatted set duration."
};

export function createSetPlanner(){
 const section=make("section",undefined,"set-planner");
 section.id="set-planner";section.setAttribute("aria-labelledby","set-plan-heading");
 section.innerHTML='<h2 id="set-plan-heading">Set planning / source timeline</h2><p>Load a local track above, add it to your set, then load the next track. Only derived measurements and track labels are kept in memory. Build a cue-trimmed arrangement; this is not a rendered mix or a crowd forecast.</p><div class="controls"><button id="plan-add" type="button" class="primary" disabled>Add analysed track</button><button id="plan-export" type="button" disabled>Export plan JSON</button><button id="plan-save" type="button" disabled>Save set project</button><button id="plan-cues" type="button" disabled>Export printable cue sheet</button><label><input id="plan-cue-names" type="checkbox"> Include visible track names</label><span id="plan-cue-privacy" class="hint" aria-live="polite">Cue sheet uses anonymous track aliases by default; contains planned timings only.</span><label for="plan-open">Replace set from project</label><input id="plan-open" type="file" accept=".json,application/json"><button id="plan-clear" type="button" disabled>Clear set</button></div><details id="plan-snapshot-panel"><summary>Anonymous timing snapshot (JSON)</summary><p class="hint">Shares planned cue and overlap timings and numbered recording aliases only; no names, hashes, audio, measurements or feedback. Timing patterns can still identify a set. Review the exact JSON before saving. This is not a playable project.</p><div class="controls"><button id="plan-snapshot-preview" type="button" disabled>Preview snapshot</button><button id="plan-snapshot-save" type="button" disabled>Save preview JSON</button><label for="plan-snapshot-open">Inspect a received snapshot (read only)</label><input id="plan-snapshot-open" type="file" accept=".json,application/json"></div><label for="plan-snapshot-text">Snapshot content</label><textarea id="plan-snapshot-text" readonly rows="8" cols="30"></textarea><p id="plan-snapshot-status" role="status"></p></details><p id="plan-current" class="hint">No analysed track to add.</p><p id="plan-status" role="status" aria-live="polite">Add a track to begin.</p><div class="measurement-grid plan-stats"><article><h3>Occurrences</h3><strong id="plan-count">0</strong></article><article><h3>Planned duration</h3><strong id="plan-duration">0:00</strong></article><article><h3>Total overlap</h3><strong id="plan-overlap">0 s</strong></article></div><div id="plan-rows" class="plan-rows"></div><div class="visual-header plan-visual-header"><div><h3>Explore your set</h3><p id="plan-view-description" class="hint"></p></div><div class="visual-controls"><label for="plan-mode">Set view</label><select id="plan-mode"><option value="timeline">Track lanes</option><option value="level">RMS trajectories</option><option value="heatmap">Frequency heatmap</option><option value="table">Timing table</option></select></div></div><div id="plan-chart-pane"><canvas id="plan-chart" role="img" aria-label="Planned set timeline"></canvas></div><div id="plan-table-wrap" class="table-scroll" hidden><table id="plan-table"><caption>Planned occurrence timings</caption><thead><tr><th scope="col">Track</th><th scope="col">Start</th><th scope="col">End</th><th scope="col">Source cue in</th><th scope="col">Source cue out</th><th scope="col">Rate</th><th scope="col">Overlap</th></tr></thead><tbody></tbody></table></div><div class="scrub"><label for="plan-time">Set cursor</label><input id="plan-time" type="range" min="0" max="0" value="0" step="0.01" disabled><output id="plan-clock" for="plan-time">0:00 / 0:00</output></div><div class="controls"><button id="plan-play" type="button" disabled>Preview silent timeline</button><label for="plan-speed">Preview speed</label><select id="plan-speed"><option value="1">1×</option><option value="10" selected>10×</option><option value="30">30×</option></select></div><p class="hint">Vertical cursor = selected set time. At overlaps, both sources are listed below; their levels are never summed.</p><div id="plan-active" class="plan-active"></div><div class="plan-transition"><h3>Relative upper-band duration</h3><p class="hint">Source power from 2 kHz to the reference bandwidth, before rate/pitch, EQ or fades. Choose a played reference occurrence. Overlap counts once when all active sources have comparable measurements and at least one exceeds the reference mean by your chosen margin. This is not rendered mix brightness, listening fatigue or hearing safety; thresholds are planning choices, not validated limits.</p><div class="controls"><label for="brightness-ref">Reference occurrence</label><select id="brightness-ref"></select><label for="brightness-db">Margin (dB)</label><input id="brightness-db" type="number" min="0" max="30" step="0.5" value="3"><label for="brightness-min">Sustained duration (s)</label><input id="brightness-min" type="number" min="1" max="900" step="1" value="10"></div><p id="brightness-status" role="status" aria-live="polite"></p><div id="brightness-results"></div></div><div class="plan-transition"><h3>Transition band inspection</h3><p class="hint">Cue-local source estimates before fades, EQ or pitch transformation; Quarter-second Hann-window band power when both sources have new profiles; older projects use 1-second RMS/share proxies. Different high-band frequency limits are not compared. Shared level is the weaker estimated band power, averaged over known overlap time; shared fraction compares common energy with both sources. Neither measures masking, clipping, preference or rendered loudness. High shared fraction at very low levels is not a warning. Unknown spectra are excluded, not treated as silence.</p><div id="plan-transitions" class="plan-rows"></div></div><p class="hint">Session only, up to 50 occurrences / two hours, maximum two overlapping sources. Lock fixes the occurrence position; adjust invalid overlap settings before reordering. Export report includes filenames and cue metadata. Save set project includes filenames, exact-file SHA-256 identifiers when available, cue metadata and derived audio measurements (no audio or paths). Hashes can identify known recordings; keep project files private. Imported measurements are not reverified. Projects remain local; save explicitly before leaving.</p>';
 const footer=document.querySelector("main > footer");if(!footer)throw Error("Missing set planner insertion point");footer.before(section);
 const $=id=>section.querySelector("#"+id);
 const rows=$("plan-rows"),canvas=$("plan-chart"),ctx=canvas.getContext("2d"),mode=$("plan-mode"),scrub=$("plan-time"),play=$("plan-play"),speed=$("plan-speed"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const audition=createAudition(section,(a,b,treatment)=>{treatments=replaceTreatment(plan,treatments,a,b,treatment);revision++;return treatments;});
 let palette=themeColors();
 let colors=[palette.aqua,palette.violet,palette.gold,palette.coral,palette.accent,palette.muted];
 const assets=new Map();let current=null,items=[],treatments=[],plan=buildSetPlan(assets,[]),serial=0,time=0,raf=0,last=0,lastDraw=0,playing=false,animationGeneration=0,revision=0,importGeneration=0;
 function nextId(prefix){const used=new Set([...assets.keys(),...items.map(i=>i.id),...(current?[current.id]:[])]),result=allocateSetId(prefix,serial,used);serial=result.serial;return result.id;}
 function message(s){$("plan-status").textContent=s;}
 function prune(){const ids=new Set(items.map(i=>i.assetId));for(const id of assets.keys())if(!ids.has(id))assets.delete(id);}
 function pause(){playing=false;if(raf)cancelAnimationFrame(raf);raf=0;play.textContent="Preview silent timeline";}
 function change(next,status){
  try{const candidate=buildSetPlan(assets,next),retained=normalizeTreatments(candidate,treatments,{prune:true});pause();revision++;items=next;plan=candidate;treatments=retained;time=clamp(time,0,plan.duration);prune();renderRows();refresh();message(status);return true;}
  catch(e){prune();message("Not changed: "+e.message);return false;}
 }
 function numericField(row,item,index,key,label,min,max,step){
  const wrapper=make("label",label,"plan-field"),input=make("input");input.type="number";input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(item[key]);input.setAttribute("aria-label","Track "+(index+1)+" "+label);input.dataset.field=key;
  input.addEventListener("change",()=>{
   const v=input.valueAsNumber;
   const next=items.map((it,i)=>i===index?{...it,[key]:v}:it);
   if(!change(next,"Updated "+label.toLowerCase()+" for track "+(index+1)+"."))input.value=String(item[key]);
   else rows.querySelector('[data-id="'+item.id+'"] [data-field="'+key+'"]')?.focus({preventScroll:true});
  });
  wrapper.append(input);row.append(wrapper);
 }
 function renderRows(){
  rows.replaceChildren();
  for(let i=0;i<items.length;i++){
   const item=items[i],span=plan.spans[i],asset=assets.get(item.assetId),row=make("article",undefined,"plan-row");row.dataset.id=item.id;
   const heading=make("div",undefined,"plan-row-title");heading.append(make("span",String(i+1).padStart(2,"0"),"plan-index"),make("strong",asset.name));if(asset.imported)heading.append(make("span","Imported measurements · unverified","hint"));row.append(heading,make("p",clock(span.start)+" – "+clock(span.end)+" · "+number(span.end-span.start)+" s played","hint"));
   const fields=make("div",undefined,"plan-fields");
   numericField(fields,item,i,"cueIn","Cue in (s)",0,asset.overview.duration,"any");
   numericField(fields,item,i,"cueOut","Cue out (s)",0,asset.overview.duration,"any");
   numericField(fields,item,i,"rate","Playback rate",.5,2,"any");
   numericField(fields,item,i,"overlap","Incoming overlap (s)",0,180,"any");
   if(i===0)fields.querySelector('[data-field="overlap"]').disabled=true;
   row.append(fields);const actions=make("div",undefined,"plan-row-actions");
   const lockLabel=make("label","Fixed position ","plan-lock"),lock=make("input");lock.type="checkbox";lock.checked=item.locked;lock.setAttribute("aria-label","Lock track "+(i+1));lock.addEventListener("change",()=>change(items.map((x,k)=>k===i?{...x,locked:lock.checked}:x),lock.checked?"Position locked.":"Position unlocked."));lockLabel.append(lock);actions.append(lockLabel);
   function control(label,name,disabled,fn){const b=make("button",label);b.type="button";b.setAttribute("aria-label",name+" track "+(i+1));b.disabled=disabled;b.addEventListener("click",fn);actions.append(b);}
   for(const [label,delta] of [["Up",-1],["Down",1]])control(label,"Move "+label.toLowerCase(),i+delta<0||i+delta>=items.length||item.locked||items[i+delta]?.locked,()=>{try{change(moveOccurrence(assets,items,i,i+delta),"Reordered track.");}catch(e){message("Not changed: "+e.message);}});
   control("Remove","Remove",items.slice(i).some(x=>x.locked),()=>{try{change(removeOccurrence(assets,items,i),"Removed occurrence.");}catch(e){message("Not changed: "+e.message);}});
   row.append(actions);rows.append(row);
  }
 }
 function tableRows(){const body=$("plan-table").querySelector("tbody");body.replaceChildren();for(const [i,s] of plan.spans.entries()){const row=make("tr");for(const value of [(i+1)+". "+s.name,number(s.start),number(s.end),number(s.cueIn),number(s.cueOut),s.rate+"×",number(s.overlap)])row.append(make("td",String(value)));body.append(row);}}
 function renderTransitions(){
  const host=$("plan-transitions");host.replaceChildren();
  const transitions=transitionBands(plan);
  if(!transitions.length){host.append(make("p","Add at least two occurrences to inspect transitions.","hint"));return;}

  for(const [i,t] of transitions.entries()){
   const a=plan.spans[i],b=plan.spans[i+1],card=make("article",undefined,"plan-row");
   card.append(make("strong",a.name+" → "+b.name));
   if(assets.get(a.assetId)?.imported||assets.get(b.assetId)?.imported)card.append(make("p","Imported measurements · unverified","hint"));
   if(!t.duration){card.append(make("p","No planned overlap (cut). No band comparison.","hint"));host.append(card);continue;}
   card.append(make("p",number(t.start)+"–"+number(t.end)+" s set time · "+(100*t.coverage).toFixed(1)+"% known overlap","hint"));
   if(!t.bands){card.append(make("p","Band evidence unavailable for this overlap.","hint"));host.append(card);continue;}
   const fine=t.method==="hann-band-power-v1",fmt=v=>v===null?"Zero":v.toFixed(1)+(fine?" dBFS band estimate":" dBFS proxy");
   card.append(make("p",fine?"Quarter-second Hann-window band power":"Legacy one-second RMS/share proxy","hint"));
   const table=make("table"),caption=make("caption","Source-band estimates over jointly known time"),head=make("thead"),tr=make("tr"),body=make("tbody");
   for(const name of ["Band","Outgoing","Incoming","Shared","Shared fraction","Inspect"]) {const th=make("th",name);th.scope="col";tr.append(th);}
   head.append(tr);
   for(const [k,v] of t.bands.entries()){
    const row=make("tr"),label=["Low 20–150 Hz","Mid 150–2000 Hz",fine?(t.bandUpperHz?"High 2000–"+t.bandUpperHz+" Hz":"High (different bandwidths)"):"High ≥2000 Hz"][k],th=make("th",label);th.scope="row";row.append(th);
    if(v===null){const td=make("td","Not comparable");td.colSpan=5;row.append(td);body.append(row);continue;}
    for(const val of [fmt(v.sourceADbfs),fmt(v.sourceBDbfs),fmt(v.sharedDbfs),v.sharedFraction===null?"Not defined":(100*v.sharedFraction).toFixed(1)+"%"])row.append(make("td",val));
    const cell=make("td");if(v.peakSetSec!==null){const button=make("button","Inspect "+number(v.peakSetSec)+" s");button.type="button";button.setAttribute("aria-label","Inspect transition "+(i+1)+" "+label+" at "+number(v.peakSetSec)+" seconds");button.addEventListener("click",()=>{pause();inspect(v.peakSetSec);draw();scrub.focus();});cell.append(button);}else cell.textContent="—";row.append(cell);body.append(row);
   }
   table.append(caption,head,body);const wrap=make("div",undefined,"table-scroll");wrap.append(table);card.append(wrap);host.append(card);
  }
 }
 let brightnessReport=null;
 function brightness(){
  const host=$("brightness-results"),status=$("brightness-status");host.replaceChildren();brightnessReport=null;
  const referenceId=$("brightness-ref").value;
  if(!referenceId){status.textContent="Choose a reference occurrence with a complete measured band profile.";return;}
  const fields=[$("brightness-db"),$("brightness-min")];
  if(fields.some(f=>!f.value||!f.validity.valid)){status.textContent="Enter valid margin and duration settings.";return;}
  const report=sourceBrightness(plan,{referenceId,thresholdDb:Number(fields[0].value),minSeconds:Number(fields[1].value)});
  const importedUnverified=plan.spans.some(s=>assets.get(s.assetId)?.imported);
  brightnessReport={...report,importedUnverified};
  if(report.status!=="ok"){status.textContent="Reference unavailable: requires complete comparable measurements and nonzero upper-band power.";return;}
  const fmt=v=>v.toFixed(2)+" s";
  status.textContent="Reference "+report.reference.dbfs.toFixed(1)+" dBFS band estimate (2–"+report.reference.upperHz+" Hz). Known "+fmt(report.knownSeconds)+" / "+fmt(plan.duration)+"; above margin "+fmt(report.aboveSeconds)+"; longest "+fmt(report.longestSeconds)+". "+(importedUnverified?"Imported measurements · unverified.":"");
  const table=make("table"),caption=make("caption","Trailing windows ending at the planned set end"),head=make("thead"),header=make("tr"),body=make("tbody");
  for(const label of ["Window","Elapsed","Known","Above margin"]){const th=make("th",label);th.scope="col";header.append(th);}
  head.append(header);
  for(const w of report.rolling){const row=make("tr");for(const v of [w.windowSeconds+" s",fmt(w.observedSeconds),fmt(w.knownSeconds),fmt(w.aboveSeconds)])row.append(make("td",v));body.append(row);}
  table.append(caption,head,body);const wrap=make("div",undefined,"table-scroll");wrap.append(table);host.append(wrap);
  host.append(make("p",report.spans.length+" sustained intervals; unknown intervals break continuity.","hint"));
  const list=make("div",undefined,"plan-rows");
  for(const s of report.spans.slice(0,100)){
   const card=make("article",undefined,"plan-row"),button=make("button","Inspect "+fmt(s.start));button.type="button";button.addEventListener("click",()=>{pause();inspect(s.start);draw();scrub.focus();});
   card.append(make("p",fmt(s.start)+" – "+fmt(s.end)+" · "+fmt(s.duration)+" · peak +"+s.peakDeltaDb.toFixed(1)+" dB · "+s.contributors.map(id=>plan.spans.find(p=>p.id===id)?.name??id).join(", ")),button);list.append(card);
  }
  host.append(list);if(report.spans.length>100)host.append(make("p","First 100 intervals shown; export contains all intervals.","hint"));
 }
 function refreshBrightness(){
  const ref=$("brightness-ref"),old=ref.value;ref.replaceChildren();const empty=make("option","Choose reference");empty.value="";ref.append(empty);
  for(const [i,s] of plan.spans.entries()){const option=make("option",(i+1)+". "+s.name);option.value=s.id;ref.append(option);}
  if(plan.spans.some(s=>s.id===old))ref.value=old;
  brightness();
 }
 for(const id of ["brightness-ref","brightness-db","brightness-min"])$(id).addEventListener("change",brightness);
 function resetCueDisclosure(){$("plan-cue-names").checked=false;updateCueDisclosure();}
 function updateCueDisclosure(){$("plan-cue-privacy").textContent=$("plan-cue-names").checked?"Cue sheet will include the track names visible in the planner; they may identify your recordings.":"Cue sheet uses anonymous track aliases by default; contains planned timings only.";}
 let snapshotText=null,snapshotGeneration=0;
 function resetSnapshot(){snapshotGeneration++;snapshotText=null;$("plan-snapshot-text").value="";$("plan-snapshot-save").disabled=true;$("plan-snapshot-status").textContent="No snapshot preview.";$("plan-snapshot-preview").disabled=!items.length;}
 function refresh(){
  resetSnapshot();
  resetCueDisclosure();
  $("plan-count").textContent=String(items.length);$("plan-duration").textContent=clock(plan.duration);$("plan-overlap").textContent=number(plan.overlapSec)+" s";
  $("plan-clear").disabled=!items.length;$("plan-export").disabled=!items.length;$("plan-save").disabled=!items.length;$("plan-cues").disabled=!items.length;play.disabled=!items.length;scrub.disabled=!items.length;scrub.max=String(plan.duration);
  $("plan-add").disabled=!current||items.length>=50;
  tableRows();renderTransitions();refreshBrightness();audition.update(plan,assets,treatments);inspect(time);draw();
 }
 function inspect(value){time=clamp(Number.isFinite(value)?value:0,0,plan.duration);scrub.value=String(time);$("plan-clock").textContent=clock(time)+" / "+clock(plan.duration);
  const active=$("plan-active");active.replaceChildren();
  for(const source of sourceAt(plan,time)){
   const card=make("article",undefined,"plan-source"),f=source.frame;
   card.append(make("strong",source.name),make("p","Lane "+(source.lane+1)+" · source "+number(source.sourceSec)+" s","hint"),make("p",f?"RMS "+(f.rmsDbfs===null?"Silence":f.rmsDbfs.toFixed(1)+" dBFS")+" · bass "+(f.bands===null?"Unknown":(100*f.bands[0]).toFixed(1)+"%")+" · peak "+(100*f.peak).toFixed(1)+"%":"Source frame unavailable","mono"));active.append(card);
  }
  if(!active.children.length)active.append(make("p",items.length?"End of planned timeline.":"No active source.","hint"));
 }
 function geometry(){const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight)),left=54,right=14,top=22,bottom=h-34;return {w,h,left,right,top,bottom,pw:Math.max(1,w-left-right),ph:Math.max(1,bottom-top)};}
 function draw(){
  if(!ctx||mode.value==="table")return;
  const {w,h,left,right,top,bottom,pw,ph}=geometry(),dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=palette.plot;ctx.fillRect(0,0,w,h);ctx.font="11px ui-monospace, monospace";ctx.fillStyle=palette.text;ctx.strokeStyle=palette.edge;ctx.lineWidth=1;
  const x=t=>left+pw*t/Math.max(plan.duration,.001),lanes=2,lh=ph/lanes;
  ctx.textAlign="right";
  for(let j=0;j<lanes;j++){const yy=top+lh*j;ctx.fillText("Lane "+(j+1),left-6,yy+14);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();}
  ctx.textAlign="center";const ticks=w<500?4:8;
  for(let i=0;i<=ticks;i++){const xx=left+pw*i/ticks;ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,bottom);ctx.stroke();ctx.fillText(clock(plan.duration*i/ticks),xx,h-11);}
  if(!plan.spans.length){ctx.fillText("Add analysed tracks to plan a set",left+pw/2,top+ph/2);return;}
  ctx.save();ctx.beginPath();ctx.rect(left,top,pw,ph);ctx.clip();
  for(const [i,s] of plan.spans.entries()){
   const c=colors[i%colors.length],xx=x(s.start),ww=Math.max(.25,x(s.end)-xx),yy=top+s.lane*lh+3,hh=lh-6;
   ctx.fillStyle=c;ctx.globalAlpha=.09;ctx.fillRect(xx,yy,ww,hh);ctx.globalAlpha=1;
   ctx.save();ctx.beginPath();ctx.rect(xx,yy,ww,hh);ctx.clip();
   if(mode.value==="timeline"){
    const g=ctx.createLinearGradient(0,yy,0,yy+hh);g.addColorStop(0,c+"b8");g.addColorStop(1,c+"30");ctx.fillStyle=g;ctx.fillRect(xx,yy,ww,hh);
   }else if(mode.value==="level"){
    ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();
    for(const [j,f] of s.frames.entries()){const v=f.rmsDbfs===null?0:clamp((f.rmsDbfs+90)/90,0,1),y=yy+hh-4-(hh-12)*v;if(j===0)ctx.moveTo(x(f.start),y);else ctx.lineTo(x(f.start),y);ctx.lineTo(x(f.end),y);}ctx.stroke();
   }else{
    const bands=[palette.gold,palette.aqua,palette.violet];for(const f of s.frames)for(let k=0;k<3;k++){ctx.fillStyle=bands[k];ctx.globalAlpha=f.bands===null?.09:.08+.92*f.bands[k];ctx.fillRect(x(f.start),yy+k*hh/3,Math.max(.25,x(f.end)-x(f.start)),hh/3-1);ctx.globalAlpha=1;if(f.bands===null){ctx.strokeStyle=palette.edge;ctx.beginPath();ctx.moveTo(x(f.start),yy+(k+1)*hh/3-1);ctx.lineTo(x(f.end),yy+k*hh/3);ctx.stroke();}}
   }
   ctx.fillStyle=palette.text;ctx.textAlign="left";if(ww>32){ctx.fillStyle=palette.plot+"ff";ctx.fillRect(xx+2,yy+2,Math.min(ww-4,ctx.measureText((i+1)+". "+s.name).width+8),16);ctx.fillStyle=palette.text;ctx.fillText((i+1)+". "+s.name,xx+6,yy+14);}ctx.restore();
   ctx.strokeStyle=c;ctx.lineWidth=1;ctx.strokeRect(xx,yy,ww,hh);
  }
  ctx.strokeStyle=palette.coral;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x(time),top);ctx.lineTo(x(time),bottom);ctx.stroke();ctx.restore();
 }
 function download(text,name,type="application/json"){const url=URL.createObjectURL(new Blob([text],{type})),a=make("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function switchMode(){const m=mode.value;$("plan-view-description").textContent=modeText[m];$("plan-chart-pane").hidden=m==="table";$("plan-table-wrap").hidden=m!=="table";canvas.setAttribute("aria-label",modeText[m]);if(!reduced.matches){const generation=++animationGeneration;canvas.classList.remove("chart-enter");requestAnimationFrame(()=>{if(generation===animationGeneration)canvas.classList.add("chart-enter");});}draw();}
 function tick(now){raf=0;if(!playing)return;const elapsed=Math.max(0,(now-last)/1000);last=now;time=Math.min(plan.duration,time+elapsed*Number(speed.value));if(now-lastDraw>=(reduced.matches?200:60)||time>=plan.duration){lastDraw=now;inspect(time);draw();}if(time>=plan.duration){pause();return;}raf=requestAnimationFrame(tick);}
 play.addEventListener("click",()=>{if(playing){pause();return;}if(!items.length)return;if(time>=plan.duration)inspect(0);playing=true;last=performance.now();lastDraw=0;play.textContent="Pause timeline preview";raf=requestAnimationFrame(tick);});
 mode.addEventListener("change",switchMode);scrub.addEventListener("input",()=>{pause();inspect(Number(scrub.value));draw();});
 canvas.addEventListener("pointerdown",e=>{if(!items.length)return;pause();const b=canvas.getBoundingClientRect(),g=geometry();inspect((e.clientX-b.left-g.left)/g.pw*plan.duration);draw();});
 $("plan-add").addEventListener("click",()=>{if(!current||items.length>=50)return;assets.set(current.id,current);change([...items,{id:nextId("occ"),assetId:current.id,cueIn:0,cueOut:current.overview.duration,rate:1,overlap:0,locked:false}],"Added "+current.name+". Analyse another track or add this track again.");});
 $("plan-clear").addEventListener("click",()=>{if(confirm("Clear all planned occurrences?"))change([],"Set cleared.");});
 $("plan-export").addEventListener("click",()=>{const data={schemaVersion:1,kind:"crowdread-set-planning-report",timelineKind:"planned-source-only",brightnessEvidence:brightnessReport,durationSec:plan.duration,overlapSec:plan.overlapSec,transitionEvidence:{version:BAND_REPORT_VERSION,kind:"pre-fader-source-estimates",transitions:transitionBands(plan).map((t,i)=>({...t,importedUnverified:Boolean(assets.get(plan.spans[i].assetId)?.imported||assets.get(plan.spans[i+1].assetId)?.imported)}))},occurrences:plan.spans.map(({frames,bandFrames,...s})=>s)};download(JSON.stringify(data,null,2),"crowdread-set-plan.json");});
 $("plan-cue-names").addEventListener("change",updateCueDisclosure);
 $("plan-cues").addEventListener("click",()=>{try{const buildRevision=typeof __CROWDREAD_BUILD_REVISION__==="undefined"?null:__CROWDREAD_BUILD_REVISION__;download(renderCueSheet(plan,{includeNames:$("plan-cue-names").checked,buildRevision}),"crowdread-cue-sheet.html","text/html;charset=utf-8");resetCueDisclosure();message("Cue sheet saved locally; open it in your browser to print or save as PDF.");}catch(e){message("Cue sheet not saved: "+e.message);}});
 $("plan-snapshot-preview").addEventListener("click",()=>{resetSnapshot();try{snapshotText=encodeSetSnapshot(plan);$("plan-snapshot-text").value=snapshotText;$("plan-snapshot-save").disabled=false;$("plan-snapshot-status").textContent="Review this exact content before saving.";}catch(e){$("plan-snapshot-status").textContent=e.message;}});
 $("plan-snapshot-save").addEventListener("click",()=>{if(snapshotText===null)return;download(snapshotText,"crowdread-anonymous-snapshot.json");resetSnapshot();$("plan-snapshot-status").textContent="Snapshot saved locally. No upload performed.";});
 $("plan-snapshot-open").addEventListener("change",async()=>{const input=$("plan-snapshot-open"),file=input.files?.[0];input.value="";if(!file)return;resetSnapshot();const generation=snapshotGeneration;try{if(file.size>SNAPSHOT_MAX_BYTES)throw Error("Snapshot exceeds 32 KiB");const received=decodeSetSnapshot(await file.text());if(generation!==snapshotGeneration)return;$("plan-snapshot-text").value=JSON.stringify(received,null,2);$("plan-snapshot-status").textContent="Received timing snapshot, read only; your current plan is unchanged.";}catch(e){if(generation===snapshotGeneration)$("plan-snapshot-status").textContent="Snapshot not opened: "+e.message;}});
 $("plan-save").addEventListener("click",()=>{try{download(encodeSetProject(assets,items,treatments),"crowdread-set-project.json");message("Project saved locally; contains filenames and derived measurements, not audio.");}catch(e){message("Project not saved: "+e.message);}});
 $("plan-open").addEventListener("change",async()=>{const input=$("plan-open"),file=input.files?.[0];input.value="";const generation=++importGeneration,started=revision;if(!file)return;try{if(file.size>PROJECT_MAX_BYTES)throw Error("Project exceeds 16 MiB");const restored=decodeSetProject(await file.text());if(generation!==importGeneration||started!==revision)return;if(items.length&&!confirm("Replace the current set with this saved project? Unsaved set changes will be lost."))return;pause();revision++;assets.clear();for(const [id,a] of restored.assets)assets.set(id,a);items=restored.items;plan=restored.plan;treatments=restored.treatments;serial=Math.max(serial,restored.serial);if(current)current={...current,id:nextId("asset")};time=0;renderRows();refresh();message("Project restored. Imported measurements are unverified; audio is not included.");}catch(e){if(generation===importGeneration&&started===revision)message("Project not restored: "+e.message);}});
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(draw).observe(canvas);else window.addEventListener("resize",draw);
 window.addEventListener("pagehide",()=>{pause();revision++;importGeneration++;assets.clear();items=[];treatments=[];current=null;plan=buildSetPlan(assets,[]);time=0;renderRows();refresh();});
 window.addEventListener("crowdread:theme",()=>{palette=themeColors();colors=[palette.aqua,palette.violet,palette.gold,palette.coral,palette.accent,palette.muted];draw();});
 switchMode();refresh();
 return {setCurrent(overview,name,hash){current={id:nextId("asset"),name,...(hash?{sourceHash:hash}:{}),overview:{duration:overview.duration,frames:overview.frames,bandProfile:overview.bandProfile}};$("plan-current").textContent="Ready: "+name+" · "+clock(overview.duration);$("plan-add").disabled=items.length>=50;},clearCurrent(){current=null;$("plan-current").textContent="No analysed track to add.";$("plan-add").disabled=true;}};
}
