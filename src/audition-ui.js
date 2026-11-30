import {acquireAudioJob} from "./audio-job-gate.mjs";
import {compareRenderedSpectra} from "./rendered-spectrum.mjs";
import {treatmentFor,cleanTreatment} from "./transition-treatment.mjs";
import {auditionWindow,decodeDeck,renderAudition,neutral,sharedAttenuation,encodeWav,MAX_SAMPLES} from "./audition.mjs";

export function createAudition(host,onTreatment){
 const panel=document.createElement("section");panel.className="plan-audition";
 panel.innerHTML='<h3>Local transition audition · experimental</h3><p class="hint">Choose the exact two local source files again. Exact encoded-file SHA-256 is checked when recorded in the project; older or unsupported-context sources have duration-only checks. A matching hash does not reverify imported measurements. 44.1 kHz stereo, rate changes pitch, no pitch lock. Treatments are saved per adjacent occurrence pair in the set project (not audio or excerpt offset). Removing the overlap or breaking adjacency discards its treatment. Compare a neutral linear fade against editable EQ and fade on up to 30 seconds of overlap. Rendered sample peaks are not true peak, loudness or preference. Preview audio is attenuated equally for both versions; start at low listening volume.</p><div class="plan-fields"><label class="plan-field">Transition<select id="audition-pair"></select></label><label class="plan-field">Offset into overlap (s)<input id="audition-offset" type="number" min="0" value="0" step="any"></label><label class="plan-field">Outgoing local audio<input id="audition-a" type="file" accept="audio/*,.flac,.ogg,.wav,.mp3"></label><label class="plan-field">Incoming local audio<input id="audition-b" type="file" accept="audio/*,.flac,.ogg,.wav,.mp3"></label><label class="plan-field">Treatment fade<select id="audition-curve"><option value="linear">Linear</option><option value="equal-power">Equal power</option></select></label></div><div id="audition-eq" class="plan-fields"></div><div class="controls"><button type="button" id="audition-render">Render A/B locally</button><button type="button" id="audition-clear">Clear audio / cancel result</button></div><p id="audition-status" role="status" class="hint"></p><div id="audition-results" hidden><p id="audition-metrics"></p><div id="audition-spectrum"></div><label for="audition-original">A — neutral linear</label><audio id="audition-original" controls preload="metadata"></audio><label for="audition-treated">B — adjusted</label><audio id="audition-treated" controls preload="metadata"></audio></div>';
 host.append(panel);
 const $=id=>panel.querySelector("#audition-"+id),pair=$("pair"),offset=$("offset"),a=$("a"),b=$("b"),render=$("render"),clear=$("clear"),result=$("results"),status=$("status"),players=[$("original"),$("treated")];
 let pairs=[],saved=[],generation=0,busy=false,urls=[];
 const settings=[{},{}];
 for(let i=0;i<2;i++)for(const [key,label] of [["gain","Trim"],["low","Low shelf 150 Hz"],["mid","Mid peak 650 Hz"],["high","High shelf 2 kHz"]]){
  const field=document.createElement("label");field.className="plan-field";field.textContent=(i?"Incoming ":"Outgoing ")+label+" (dB)";
  const input=document.createElement("input");input.id="audition-deck-"+i+"-"+key;input.type="number";input.min="-24";input.max="6";input.step="1";input.value="0";settings[i][key]=input;field.append(input);$("eq").append(field);
 }
 function enable(){render.disabled=busy||!pairs.length||!a.files?.length||!b.files?.length;}
 function discard(message){generation++;for(const p of players){p.pause();p.removeAttribute("src");p.load();}for(const u of urls)URL.revokeObjectURL(u);urls=[];$("spectrum").replaceChildren();result.hidden=true;status.textContent=message;enable();}
 function reset(message){a.value="";b.value="";discard(message);}
 function selectedPair(){return pairs[Number(pair.value)];}
 function readTreatment(){return cleanTreatment({curve:$("curve").value,decks:settings.map(d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v.valueAsNumber])))});}
 function showTreatment(){const x=selectedPair(),t=treatmentFor(saved,x?.a.id,x?.b.id);$("curve").value=t.curve;for(const [i,d] of t.decks.entries())for(const [k,v] of Object.entries(d))settings[i][k].value=String(v);for(const c of [$("curve"),...settings.flatMap(Object.values)])c.disabled=!x;}
 function select(){showTreatment();offset.value="0";offset.max=String(Math.max(0,(pairs[Number(pair.value)]?.b.overlap??0)-.001));reset(pairs.length?"Select both exact local source files.":"Add a transition with positive overlap.");}
 pair.addEventListener("change",select);
 for(const control of [a,b,offset])control.addEventListener("change",()=>discard("Settings changed; render again."));
 for(const control of [$("curve"),...settings.flatMap(Object.values)])control.addEventListener("change",()=>{const x=selectedPair();if(!x)return;try{saved=onTreatment(x.a.id,x.b.id,readTreatment());discard("Treatment saved in set; render again.");}catch(e){showTreatment();discard("Treatment not changed: "+e.message);}});
 clear.addEventListener("click",()=>reset(busy?"Result cancelled; current browser decode/render must finish before another job.":"Local audio cleared."));
 for(const [i,p] of players.entries())p.addEventListener("play",()=>{players[1-i].pause();document.querySelector("#preview")?.pause();});
 document.querySelector("#preview")?.addEventListener("play",()=>players.forEach(p=>p.pause()));
 render.addEventListener("click",async()=>{
  if(busy||!a.files?.[0]||!b.files?.[0])return;
  const selected=pairs[Number(pair.value)];if(!selected)return;
  const first=a.files[0],second=b.files[0];
  let release;
  try{release=acquireAudioJob();}catch(e){status.textContent=e.message;return;}
  const run=generation+1;busy=true;
  try{
   discard("Decoding local sources…");
   const window=auditionWindow(selected.a,selected.b,offset.valueAsNumber),treatment=readTreatment();
   const one=await decodeDeck(first,selected.durationA,MAX_SAMPLES,selected.hashA);if(run!==generation)return;
   const two=await decodeDeck(second,selected.durationB,MAX_SAMPLES-one.length*one.numberOfChannels,selected.hashB);if(run!==generation)return;
   status.textContent="Rendering neutral and adjusted excerpts…";
   const original=await renderAudition([one,two],window,{curve:"linear",decks:[neutral(),neutral()]});if(run!==generation)return;
   const treated=await renderAudition([one,two],window,treatment);if(run!==generation)return;
   const attenuation=sharedAttenuation(original.metrics.peak,treated.metrics.peak);
   const rendered=[original,treated];
   const spectral=compareRenderedSpectra(original.channels,treated.channels);
   showSpectrum($("spectrum"),spectral,window.offset);
   for(const [i,x] of rendered.entries()){const u=URL.createObjectURL(new Blob([encodeWav(x.channels,attenuation)],{type:"audio/wav"}));urls.push(u);players[i].src=u;}
   const fmt=m=>(m.peakDbfs===null?"silence":m.peakDbfs.toFixed(2)+" dBFS sample peak")+"; "+m.overFullScaleSamples+" samples above full scale";
   $("metrics").textContent="A: "+fmt(original.metrics)+" | B: "+fmt(treated.metrics)+" | Shared preview gain "+(20*Math.log10(attenuation)).toFixed(2)+" dB. Values measured before preview attenuation.";
   const sourceRange=s=>s.from.toFixed(3)+"–"+s.until.toFixed(3)+" s at "+s.rate+"×";
   result.hidden=false;status.textContent="Rendered "+window.seconds.toFixed(2)+" s locally. "+(selected.hashA&&selected.hashB?"Both source SHA-256 hashes match.":"Source identity unverified for one or both files.")+" Requested source windows (before endpoint rounding): outgoing "+sourceRange(window.sources[0])+"; incoming "+sourceRange(window.sources[1])+".";
  }catch(e){if(run===generation)discard("Audition not rendered: "+e.message);}
  finally{release();busy=false;enable();}
 });
 return {update(plan,assets,treatments){
  const prior=selectedPair();saved=treatments;
  pairs=plan.spans.slice(1).flatMap((s,i)=>s.overlap>0?[{a:plan.spans[i],b:s,durationA:assets.get(plan.spans[i].assetId).overview.duration,durationB:assets.get(s.assetId).overview.duration,hashA:assets.get(plan.spans[i].assetId).sourceHash,hashB:assets.get(s.assetId).sourceHash}]:[]);
  pair.replaceChildren();for(const [i,x] of pairs.entries()){const opt=document.createElement("option");opt.value=String(i);opt.textContent=x.a.name+" → "+x.b.name;pair.append(opt);}
  const idx=prior?pairs.findIndex(x=>x.a.id===prior.a.id&&x.b.id===prior.b.id):-1;if(idx>=0)pair.value=String(idx);
  pair.disabled=!pairs.length;select();
 }};
}

function showSpectrum(host,s,offset){
 const p=document.createElement("p");
 p.textContent="Actual pre-attenuation stereo PCM spectrum: 44.1 kHz, 8192-sample Hann frames, "+(100*s.a.coverage).toFixed(1)+"% excerpt time covered by complete frames. No tail extrapolation; band-center assignment is approximate. Band dBFS denotes mean-square power, not loudness, masking, preference or hearing risk.";
 host.replaceChildren(p);
 if(!s.bands.length){const q=document.createElement("p");q.textContent="Excerpt too short for one complete spectral frame; spectral comparison unavailable.";host.append(q);return;}
 const fmt=(x,suffix="")=>x===null?"—":x.toFixed(2)+suffix;
 const table=(caption,headers,rows)=>{
  const wrap=document.createElement("div");wrap.style.overflowX="auto";
  const t=document.createElement("table"),c=t.createCaption();c.textContent=caption;
  const h=t.createTHead().insertRow();
  for(const title of headers){const th=document.createElement("th");th.scope="col";th.textContent=title;h.append(th);}
  const body=t.createTBody();
  for(const row of rows){const tr=body.insertRow();for(const v of row)tr.insertCell().textContent=v;}
  wrap.append(t);return wrap;
 };
 host.append(table("Rendered band comparison (B minus A)",["Band (Hz)","A dBFS","B dBFS","Δ dB"],
 s.bands.map(x=>[x.label+" "+x.low+"–"+x.high,fmt(x.a),fmt(x.b),fmt(x.delta)])));
 const details=document.createElement("details"),heading=document.createElement("summary");
 heading.textContent="Relative brightness over overlap time";details.append(heading);
 const hint=document.createElement("p");
 hint.textContent="Upper-band share is 2–20 kHz power divided by all measured band power; a change in share can come from less bass rather than more treble. Absolute upper-band change is shown separately. Near-silent share is unavailable. These are descriptive A/B comparisons, not a comfort threshold.";
 details.append(hint,table("Aligned complete-frame intervals, seconds into overlap",["Time (s)","A upper share","B upper share","Δ percentage points","Δ upper dB"],
 s.windows.map(x=>[(offset+x.start).toFixed(2)+"–"+(offset+x.end).toFixed(2),fmt(x.a===null?null:100*x.a,"%"),fmt(x.b===null?null:100*x.b,"%"),fmt(x.upperShareDelta===null?null:100*x.upperShareDelta),fmt(x.upperDbDelta)])));
 host.append(details);
}
