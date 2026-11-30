import { chartValue, frameAt, peakBuckets } from "../visual-lab/metrics.mjs";
import musav from "../docs/research/MUSAV_BASELINE.json";
import fme from "../docs/research/FME24_TEMPORAL_BASELINE.json";
import deam from "../docs/research/DEAM_STATIC_AUDIT.json";
import raveform from "../docs/research/RAVEFORM_AGGREGATE.json";
import { createSetPlanner } from "./set-planner.js";
import { encodeSourcePreview } from "./source-preview.mjs";

const $ = id => document.getElementById(id);
function chartColors(){
  const css=getComputedStyle(document.documentElement),color=name=>css.getPropertyValue("--"+name).trim();
  return {rms:color("aqua"),bass:color("gold"),brightness:color("violet"),low:color("gold"),mid:color("aqua"),high:color("violet"),text:color("text"),grid:color("edge"),background:color("plot"),cursor:color("coral")};
}
const formatTime = seconds => Math.floor(Math.max(0,seconds)/60)+":"+String(Math.floor(Math.max(0,seconds)%60)).padStart(2,"0");
const formatDb = value => value===null ? "Silence" : value.toFixed(1)+" dBFS";
const formatPercent = value => value===null ? "Unknown" : (100*value).toFixed(1)+"%";
const formatHz = value => value===null ? "Unknown" : Math.round(value)+" Hz";
const MODES = {
  line:{title:"Feature trajectories",caption:"RMS: −90 to 0 dBFS; bass: 0–100% of sampled spectral power; brightness: 0–6 kHz (clipped for display). Independent scales, not audience energy.",legend:[["rms","RMS level"],["bass","Bass share · dashed"],["brightness","Brightness · dotted"]]},
  area:{title:"RMS level",caption:"Measured digital signal level, not LUFS or audience response. Silence and values below −90 dBFS are drawn at the floor.",legend:[["rms","RMS dBFS"]]},
  bars:{title:"Peak envelope",caption:"Maximum absolute sample in each one-second frame; display clipped at full scale. Peaks are not integrated loudness.",legend:[["rms","Peak amplitude"]]},
  heatmap:{title:"Frequency balance",caption:"Estimated distribution of spectral power from two short Hann-windowed FFT samples per second. Each band has its own row; unknown/silent frames are hatched.",legend:[["low","Low 20–150 Hz"],["mid","Mid 150–2,000 Hz"],["high","High ≥2,000 Hz"]]},
  waveform:{title:"Multichannel waveform",caption:"Minimum and maximum PCM samples across all channels; coarse overview, not a phase-aligned mix.",legend:[["rms","Waveform envelope"]]},
  table:{title:"Numeric measurements",caption:"One row per analysis second, including the final partial frame. Unknown spectral quantities remain unknown.",legend:[]}
};

function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function makeRow(values){const tr=node("tr");for(const value of values)tr.append(node("td",String(value)));return tr;}
function evidence(){
  const main=musav.results.find(x=>x.path.endsWith(".arousal.all.agreement.gt.ct"));
  const valence=musav.results.find(x=>x.path.endsWith(".valence.all.agreement.gt.ct"));
  const panel=$("research-results");panel.replaceChildren();
  const items=[
    ["Arousal ranking",main.all, "MusAV · consistent comparisons"],
    ["Within genre",main.sameGenre,"MusAV · same-genre subset"],
    ["Valence ranking",valence.all,"MusAV · consistent comparisons"]
  ];
  for(const [title,result,subtitle] of items){
    const card=node("article",undefined,"research-card");card.append(node("h3",title),node("strong",(result.accuracy*100).toFixed(1)+"%","research-number"),node("p",result.correct+" / "+(result.correct+result.incorrect)+" correct · "+subtitle,"hint"));panel.append(card);
  }
  const temporal=node("article",undefined,"research-card");temporal.append(node("h3","Time-varying ratings"),node("strong",(100*fme.arousal.fractionOverPoint2).toFixed(1)+"%","research-number"),node("p",fme.arousal.n+" adjacent FME-24 annotation changes · arousal moved >0.2 on −1 to +1 scale","hint"));panel.append(temporal);
  const variation=node("article",undefined,"research-card");variation.append(node("h3","Listener variation"),node("strong",deam.all.arousal.meanAnnotatorSD.toFixed(2)+" / 9","research-number"),node("p",deam.all.songs+" DEAM songs · mean within-song arousal rating SD (scale 1–9); public mirror, official archive not cross-checked.","hint"));panel.append(variation);
  const bpm=raveform.dnb_fixed_174_bpm_baseline,phrase=raveform.dnb_reference_anchor_phrase_baselines,first=phrase.fold_held_out_fitted_bars.one_second;
  const tempoCard=node("article",undefined,"research-card");tempoCard.append(node("h3","Fixed tempo prior"),node("strong",(100*bpm.fraction_within_0_5_bpm).toFixed(1)+"%","research-number"),node("p",bpm.within_0_5_bpm+" / "+bpm.n+" Raveform DnB annotations within ±0.5 BPM of 174; not a measured tempo estimator.","hint"));panel.append(tempoCard);
  const phraseCard=node("article",undefined,"research-card");phraseCard.append(node("h3","Fixed phrase prior"),node("strong",(100*first.recall).toFixed(1)+"%","research-number"),node("p",first.tp+" / "+phrase.eligible_single_tempo_first_downbeat+" eligible first drops within ±1 s with held-fold-out phrase fit; annotated tempo/downbeat supplied.","hint"));panel.append(phraseCard);
  $("research-limit").textContent="Research baselines, not CrowdRead accuracy. MusAV contained "+musav.dnbTaggedTracks+" DnB-tagged track under our explicit genre filter and no two-track DnB comparison. FME-24 uses film excerpts and change-selected annotations. DEAM listener-rated arousal-to-valence regression performed worse than a constant baseline in the separate 58-song cohort. Raveform contains "+raveform.accepted_tracks+" accepted track annotations, including "+raveform.dnb.tracks+" DnB tracks; no no-drop tracks, and phrase estimates use reference tempo/downbeat. None calibrates actual dance-floor response.";
}

export function createVisuals(){
  const canvas=$("wave"),ctx=canvas.getContext("2d"),mode=$("visual-mode"),scrub=$("visual-time"),audio=$("preview"),table=$("frame-table"),tbody=table.querySelector("tbody"),chartPane=$("chart-pane"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let COLORS=chartColors();
  window.addEventListener("crowdread:theme",()=>{COLORS=chartColors();draw();});
  let analysis=null,legacy=null,mediaUrl=null,trackName="",time=0,raf=0,lastDraw=0;
  const feedback=[];
  let viewGeneration=0,trackToken=0,disposePreview=()=>{};
  function readout(){
    const f=analysis?frameAt(analysis.frames,time):null;
    $("time-readout").textContent=formatTime(time)+" / "+formatTime(analysis?.duration??0);
    $("rms-value").textContent=f?formatDb(f.rmsDbfs):"—";
    $("bass-value").textContent=f?formatPercent(f.bands?.[0]??null):"—";
    $("brightness-value").textContent=f?formatHz(f.centroidHz):"—";
    $("peak-value").textContent=f?(f.peak*100).toFixed(1)+"%":"—";
    $("track-rms").textContent=analysis?formatDb(analysis.rmsDbfs):"—";
    scrub.value=String(time);
  }
  function tableRows(){
    tbody.replaceChildren();
    if(!analysis)return;
    const frag=document.createDocumentFragment();
    for(const f of analysis.frames)frag.append(makeRow([f.start.toFixed(2)+"–"+f.end.toFixed(2),formatDb(f.rmsDbfs),(f.peak*100).toFixed(1)+"%",...(f.bands??[null,null,null]).map(formatPercent),formatHz(f.centroidHz)]));
    tbody.append(frag);
  }
  function draw(){
    if(!ctx||mode.value==="table")return;
    const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=COLORS.background;ctx.fillRect(0,0,w,h);
    const l=w<500?46:66,r=15,top=17,bottom=h-35,pw=Math.max(1,w-l-r),ph=Math.max(1,bottom-top);
    const duration=analysis?.duration??0,x=t=>l+pw*t/Math.max(duration,0.001),y=v=>bottom-ph*v;
    ctx.font="11px ui-monospace, monospace";ctx.fillStyle=COLORS.text;ctx.textAlign="right";ctx.strokeStyle=COLORS.grid;ctx.lineWidth=1;
    const ticks=mode.value==="heatmap"?3:4;
    for(let i=0;i<=ticks;i++){const yy=top+ph*i/ticks;ctx.beginPath();ctx.moveTo(l,yy);ctx.lineTo(l+pw,yy);ctx.stroke();
      if(mode.value==="area")ctx.fillText(String(Math.round(-90*i/ticks)),l-7,yy+4);
      else if(mode.value==="waveform")ctx.fillText((1-2*i/ticks).toFixed(1),l-7,yy+4);
      else if(mode.value==="bars"||mode.value==="line")ctx.fillText(String(Math.round(100*(1-i/ticks))),l-7,yy+4);
    }
    const steps=w<500?4:8;
    ctx.textAlign="center";for(let i=0;i<=steps;i++){const xx=l+pw*i/steps;ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,bottom);ctx.stroke();if(duration>0)ctx.fillText(formatTime(duration*i/steps),xx,h-13);}
    if(!analysis){
      if(mode.value==="waveform"&&legacy?.length){ctx.strokeStyle=COLORS.rms;ctx.beginPath();for(let i=0;i<legacy.length/2;i++){const xx=l+(i+.5)*pw/(legacy.length/2);ctx.moveTo(xx,y((legacy[i*2]+1)/2));ctx.lineTo(xx,y((legacy[i*2+1]+1)/2));}ctx.stroke();}
      else{ctx.fillStyle=COLORS.text;ctx.fillText("Load audio to inspect measurements",l+pw/2,top+ph/2);}
      return;
    }
    const frames=analysis.frames;
    ctx.save();ctx.beginPath();ctx.rect(l,top,pw,ph);ctx.clip();
    if(mode.value==="line"||mode.value==="area"){
      const keys=mode.value==="area"?["rms"]:["rms","bass","brightness"];
      for(const key of keys){
        const segments=[];let points=[];
        for(const f of frames){const v=chartValue(f,key);if(v===null){if(points.length)segments.push(points);points=[];continue;}points.push([x(f.start),y(v)],[x(f.end),y(v)]);}
        if(points.length)segments.push(points);
        ctx.strokeStyle=COLORS[key];ctx.lineWidth=2;ctx.setLineDash(key==="bass"?[7,4]:key==="brightness"?[2,4]:[]);
        for(const seg of segments){ctx.beginPath();ctx.moveTo(...seg[0]);for(let i=1;i<seg.length;i++)ctx.lineTo(...seg[i]);if(mode.value==="area"){const grad=ctx.createLinearGradient(0,top,0,bottom);grad.addColorStop(0,COLORS.rms+"8c");grad.addColorStop(1,COLORS.rms+"0a");ctx.lineTo(seg.at(-1)[0],bottom);ctx.lineTo(seg[0][0],bottom);ctx.closePath();ctx.fillStyle=grad;ctx.fill();}else ctx.stroke();if(mode.value==="area"){ctx.beginPath();ctx.moveTo(...seg[0]);for(let i=1;i<seg.length;i++)ctx.lineTo(...seg[i]);ctx.stroke();}}
      }
      ctx.setLineDash([]);
    }else if(mode.value==="bars"){
      const count=Math.min(frames.length,Math.max(1,Math.floor(pw/3))),bins=new Float32Array(count);
      for(const f of frames){const a=Math.min(count-1,Math.floor(f.start/duration*count)),b=Math.min(count-1,Math.ceil(f.end/duration*count)-1);for(let i=a;i<=b;i++)bins[i]=Math.max(bins[i],Math.min(1,f.peak));}
      const grad=ctx.createLinearGradient(0,top,0,bottom);grad.addColorStop(0,COLORS.bass);grad.addColorStop(1,COLORS.rms);ctx.fillStyle=grad;
      for(let i=0;i<count;i++){const xx=l+i*pw/count;ctx.fillRect(xx,y(bins[i]),Math.max(1,pw/count-1),ph*bins[i]);}
    }else if(mode.value==="heatmap"){
      const rows=[COLORS.low,COLORS.mid,COLORS.high];
      for(const f of frames)for(let i=0;i<3;i++){const xx=x(f.start),ww=Math.max(.5,x(f.end)-xx),yy=top+i*ph/3;ctx.fillStyle=rows[i];ctx.globalAlpha=f.bands?0.06+0.94*f.bands[i]:0.09;ctx.fillRect(xx,yy,ww,ph/3-2);ctx.globalAlpha=1;if(!f.bands){ctx.strokeStyle=COLORS.grid;ctx.beginPath();ctx.moveTo(xx,yy+ph/3-2);ctx.lineTo(xx+ww,yy);ctx.stroke();}}
    }else if(mode.value==="waveform"){
      const bins=peakBuckets(analysis.wave,duration,Math.max(1,Math.min(4096,Math.floor(pw))));
      const grad=ctx.createLinearGradient(0,top,0,bottom);grad.addColorStop(0,COLORS.brightness);grad.addColorStop(.5,COLORS.rms);grad.addColorStop(1,COLORS.bass);ctx.strokeStyle=grad;ctx.beginPath();
      for(let i=0;i<bins.length;i++){const f=bins[i];if(!f)continue;const xx=l+(i+.5)*pw/bins.length;ctx.moveTo(xx,y((Math.max(-1,Math.min(1,f.min))+1)/2));ctx.lineTo(xx,y((Math.max(-1,Math.min(1,f.max))+1)/2));}ctx.stroke();
    }
    for(const item of feedback.filter(f=>f.trackToken===trackToken)){ctx.strokeStyle=COLORS.brightness;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(x(item.timeSec),top);ctx.lineTo(x(item.timeSec),bottom);ctx.stroke();}
    ctx.setLineDash([]);ctx.strokeStyle=COLORS.cursor;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x(time),top);ctx.lineTo(x(time),bottom);ctx.stroke();ctx.restore();
    if(mode.value==="heatmap"){ctx.fillStyle=COLORS.text;ctx.textAlign="right";["Low","Mid","High"].forEach((label,i)=>ctx.fillText(label,l-7,top+(i+.5)*ph/3));}
  }
  function changeMode(){
    const data=MODES[mode.value];if(!data)return;
    viewGeneration++;$("visual-title").textContent=data.title;$("visual-caption").textContent=data.caption;
    canvas.setAttribute("aria-label",data.title+" over track time. Use time slider or numeric table for values.");
    const legend=$("visual-legend");legend.replaceChildren();for(const [color,label] of data.legend)legend.append(node("span",label,"legend-"+color));
    legend.append(node("span","Cursor · selected time","legend-cursor"));if(feedback.some(f=>f.trackToken===trackToken))legend.append(node("span","Dotted line · observations","legend-brightness"));
    chartPane.hidden=mode.value==="table";table.parentElement.hidden=mode.value!=="table";if(mode.value==="table")tableRows();
    if(!reduced.matches){const generation=viewGeneration;canvas.classList.remove("chart-enter");requestAnimationFrame(()=>{if(generation===viewGeneration)canvas.classList.add("chart-enter");});}
    draw();
  }
  function updateTime(value,seek=false){if(!analysis)return;time=Math.max(0,Math.min(analysis.duration,Number.isFinite(value)?value:0));if(seek&&mediaUrl&&Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,time);readout();draw();}
  function stopAnimation(){if(raf)cancelAnimationFrame(raf);raf=0;}
  function animate(now){raf=0;if(audio.paused||audio.ended||reduced.matches)return;if(now-lastDraw>=60){lastDraw=now;updateTime(audio.currentTime);}raf=requestAnimationFrame(animate);}
  audio.addEventListener("play",()=>{stopAnimation();if(!reduced.matches)raf=requestAnimationFrame(animate);});
  for(const event of ["pause","ended","timeupdate","seeked"])audio.addEventListener(event,()=>{if(event!=="timeupdate")stopAnimation();updateTime(audio.currentTime);if(event==="seeked"&&!audio.paused&&!reduced.matches&&!raf)raf=requestAnimationFrame(animate);});
  reduced.addEventListener("change",()=>{stopAnimation();if(!reduced.matches&&!audio.paused)raf=requestAnimationFrame(animate);});
  mode.addEventListener("change",changeMode);scrub.addEventListener("input",()=>updateTime(Number(scrub.value),true));
  canvas.addEventListener("pointerdown",event=>{if(!analysis)return;const box=canvas.getBoundingClientRect(),left=box.width<500?46:66;updateTime((event.clientX-box.left-left)/Math.max(1,box.width-left-15)*analysis.duration,true);});
  if(typeof ResizeObserver!=="undefined")new ResizeObserver(draw).observe(canvas);else window.addEventListener("resize",draw);
  const rating=$("rating"),note=$("rating-note"),record=$("record-rating"),exportButton=$("export-ratings"),clear=$("clear-ratings");
  rating.addEventListener("input",()=>{$("rating-value").textContent=rating.value;});
  function showFeedback(){const body=$("ratings-list");body.replaceChildren();for(const f of feedback.slice(-20).reverse())body.append(makeRow([f.trackName,formatTime(f.timeSec),f.activation,f.note||"—"]));$("rating-count").textContent=feedback.length+" subjective observations in this session";exportButton.disabled=!feedback.length;clear.disabled=!feedback.length;window.dispatchEvent(new CustomEvent("crowdread:observations",{detail:feedback.length}));changeMode();}
  record.addEventListener("click",()=>{if(!analysis||feedback.length>=1000)return;feedback.push({trackToken,trackName,timeSec:time,activation:Number(rating.value),note:note.value.slice(0,240),kind:"subjective-self-report"});note.value="";showFeedback();});
  clear.addEventListener("click",()=>{if(!feedback.length)return;if(confirm("Clear all local session observations?")){feedback.length=0;showFeedback();}});
  exportButton.addEventListener("click",()=>{if(!feedback.length)return;const blob=new Blob([JSON.stringify({schemaVersion:1,kind:"subjective-listening-observations",analysisVersion:"pcm-overview-v1",observations:feedback.map(({trackToken,...f})=>f)},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=node("a");a.href=url;a.download="crowdread-observations.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  function clearMedia(){disposePreview();disposePreview=()=>{};stopAnimation();audio.pause();audio.removeAttribute("src");audio.load();audio.hidden=true;if(mediaUrl)URL.revokeObjectURL(mediaUrl);mediaUrl=null;$("preview-status").textContent="";}
  const planner=createSetPlanner();
  evidence();changeMode();readout();
  return {
    reset(){planner.clearCurrent();analysis=null;legacy=null;time=0;trackName="";trackToken++;scrub.disabled=true;scrub.max="0";record.disabled=true;clearMedia();tbody.replaceChildren();readout();changeMode();},
    setWave(peaks){legacy=peaks;draw();},
    setOverview(overview,name,hash){planner.setCurrent(overview,name,hash);analysis=overview;trackName=name;scrub.max=String(overview.duration);scrub.disabled=false;record.disabled=false;readout();changeMode();},
    setMedia(file,buffer){
      clearMedia();
      const status=$("preview-status");
      let active=true,pending=buffer,attempted=false,timer;
      const stopTimer=()=>{clearTimeout(timer);timer=undefined;};
      const finish=()=>{pending=null;stopTimer();};
      const ready=()=>{if(!active||audio.readyState<1||audio.error||!Number.isFinite(audio.duration))return;
        finish();if(!attempted)status.textContent="Original local source preview.";};
      const fail=()=>{
        if(!active)return;
        if(attempted||!pending){finish();status.textContent="Local preview unavailable; analysis remains available.";return;}
        attempted=true;stopTimer();
        try{
          const {bytes,scale}=encodeSourcePreview(pending);finish();
          const replacement=URL.createObjectURL(new Blob([bytes],{type:"audio/wav"})),previous=mediaUrl;
          mediaUrl=replacement;audio.src=replacement;audio.load();if(previous)URL.revokeObjectURL(previous);
          status.textContent="Compatibility preview: local 22.05 kHz PCM16 from decoded analysis audio; not original fidelity."+(scale<1?" Peaks uniformly attenuated.":"");
          timer=setTimeout(()=>{if(active&&audio.readyState<1)fail();},8000);
        }catch{finish();status.textContent="Local preview unavailable; analysis remains available.";}
      };
      const onError=()=>{if(audio.error)fail();};
      audio.addEventListener("loadedmetadata",ready);audio.addEventListener("error",onError);
      disposePreview=()=>{active=false;finish();audio.removeEventListener("loadedmetadata",ready);audio.removeEventListener("error",onError);};
      status.textContent="Loading local preview…";
      mediaUrl=URL.createObjectURL(file);audio.hidden=false;audio.src=mediaUrl;audio.load();
      timer=setTimeout(()=>{if(audio.readyState>=1)ready();else fail();},8000);
    }
  };
}
