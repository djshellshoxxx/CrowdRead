// Experimental, non-calibrated technique analysis.

export const TYPES={
  "mc": {
    "label": "MC / crowd callout",
    "weight": 0.6,
    "help": "Participation and anticipation; check musical space and interruptions."
  },
  "vocal": {
    "label": "Vocal / sung hook",
    "weight": 0.6,
    "help": "Arousal and familiarity may increase; valence and clarity remain context-dependent."
  },
  "vocalChop": {
    "label": "Vocal chop / sample",
    "weight": 0.4,
    "help": "Repetition can reinforce musical identity; check spacing."
  },
  "scratch": {
    "label": "Scratch / turntablism",
    "weight": 0.4,
    "help": "Expressive rhythmic variation; check groove continuity."
  },
  "reverse": {
    "label": "Reverse sound / cymbal",
    "weight": 0.4,
    "help": "An unusual envelope can cue anticipation; a riser does not establish reversal."
  },
  "rewind": {
    "label": "Rewind / reload",
    "weight": 0.4,
    "help": "May express audience participation in sound-system genres; not necessarily a loss of momentum."
  },
  "glitch": {
    "label": "Glitch / cut",
    "weight": 0.3,
    "help": "Intentional artifacts can create texture; ordinary edits and failures can sound similar."
  },
  "stutter": {
    "label": "Stutter / beat repeat",
    "weight": 0.4,
    "help": "Short repetitions can create rhythmic accents or an intentional motif."
  },
  "repeat": {
    "label": "Short repeat cue",
    "weight": 0.3,
    "help": "Matching waveform fragments; ordinary percussion/loops can match too."
  },
  "gap": {
    "label": "Brief silence / gate cue",
    "weight": 0.2,
    "help": "A gap may make a return salient; verify whether deliberate."
  },
  "riser": {
    "label": "Riser / upward spectral movement",
    "weight": 0.5,
    "help": "Can signal change and anticipation; inspect the following phrase."
  },
  "sweep": {
    "label": "Filter / frequency sweep",
    "weight": 0.3,
    "help": "Timbre changes can create motion; spectrum alone cannot prove a filter action."
  },
  "buildup": {
    "label": "Build-up",
    "weight": 0.6,
    "help": "Anticipation may rise before release; check fulfillment."
  },
  "breakdown": {
    "label": "Breakdown / contrast fall",
    "weight": -0.2,
    "help": "Reduced movement demand may create useful contrast; not a quality penalty."
  },
  "drop": {
    "label": "Drop / release",
    "weight": 1,
    "help": "Expected release can renew movement; not all drops do so."
  },
  "bass-return": {
    "label": "Bass-return cue",
    "weight": 0.7,
    "help": "Low-band share and level rose; verify the functional drop."
  },
  "delay": {
    "label": "Delay / echo",
    "weight": 0.2,
    "help": "Rhythmic echoes and transition tails; check masking."
  },
  "reverb": {
    "label": "Reverb / wash",
    "weight": 0.2,
    "help": "Can add space; intelligibility and clarity depend on source and mix."
  },
  "modulation": {
    "label": "Flanger / phaser / modulation",
    "weight": 0.2,
    "help": "Timbral movement; mixed audio cannot uniquely reveal settings."
  },
  "distortion": {
    "label": "Distortion / bitcrush",
    "weight": 0.2,
    "help": "Adds grit or density; distinguish intentional treatment from clipping."
  },
  "doubleDrop": {
    "label": "Double drop / layered release",
    "weight": 0.7,
    "help": "Potentially strong contrast; check rhythmic and spectral compatibility."
  },
  "transition": {
    "label": "Cut / transition / switch",
    "weight": 0.3,
    "help": "Context determines whether interruption or continuity is desirable."
  }
};

export const DEFAULTS={"window":60,"budget":3,"recovery":8,"sensitivity":0.65,"includeCandidates":false};

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

const median=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),k=Math.floor(b.length/2);return b.length%2?b[k]:(b[k-1]+b[k])/2;};

export function validateEvents(duration,events){
 if(!Number.isFinite(duration)||duration<=0||duration>720)throw RangeError("Duration outside 0–720 seconds");
 if(!Array.isArray(events)||events.length>500)throw RangeError("At most 500 events");
 const seen=new Set();
 for(const e of events){
  if(!e||typeof e.id!=="string"||!e.id||seen.has(e.id)||!Object.hasOwn(TYPES,e.type)||!Number.isFinite(e.start)||!Number.isFinite(e.end)||e.start<0||e.end<=e.start||e.end>duration+1e-8||!["candidate","confirmed","rejected"].includes(e.status)||!["manual","signal"].includes(e.source)||typeof e.evidence!=="string"||e.evidence.length>300)throw RangeError("Invalid technique event");
  seen.add(e.id);
 }return events;
}

function cue(type,start,end,evidence){return {id:"signal-"+type+"-"+start.toFixed(3),type,start,end,status:"candidate",source:"signal",evidence};}

export function detectRepeats(pcm,sr){
 if(!(pcm instanceof Float32Array)||!Number.isInteger(sr)||sr<16000||sr>48000||pcm.length/sr>720)throw RangeError("Invalid repeat PCM");
 const step=Math.round(sr*.0625),lags=[.0625,.08333,.1,.125,.16667,.2,.25].map(x=>Math.round(sr*x)),result=[];
 let lastEnd=-1;
 for(let start=0;start+lags[0]*3<=pcm.length&&result.length<100;start+=step){
  if(start/sr<lastEnd-.001)continue;
  let best=null;
  for(const lag of lags){
   if(start+3*lag>pcm.length)continue;
   const n=128,g=new Float64Array(8);let a=0,b=0,c=0,ab=0,bc=0,ma=0,mb=0,mc=0;
   for(let j=0;j<n;j++){const k=start+Math.floor(j*lag/n),x=pcm[k],y=pcm[k+lag],z=pcm[k+2*lag];a+=x*x;b+=y*y;c+=z*z;ab+=x*y;bc+=y*z;ma+=x;mb+=y;mc+=z;g[j>>4]+=x*x;}
   if(Math.min(a,b,c)/n<.0001||Math.max(...g)-Math.min(...g)<.32*a/8)continue;
   const va=a-ma*ma/n,vb=b-mb*mb/n,vc=c-mc*mc/n;if(Math.min(va,vb,vc)<=1e-8)continue;
   const score=Math.min((ab-ma*mb/n)/Math.sqrt(va*vb),(bc-mb*mc/n)/Math.sqrt(vb*vc));
   if(score>.96&&Math.min(a,b,c)/Math.max(a,b,c)>.72&&(!best||score>best.score))best={lag,score};
  }
  if(best){const t=start/sr,end=(start+best.lag*3)/sr;result.push(cue("repeat",t,end,"Three adjacent fragments match at ~"+Math.round(best.lag/sr*1000)+" ms; correlation "+best.score.toFixed(2)+". Ordinary loops can match."));lastEnd=end;}
 }
 const merged=[];
 for(const r of result){const last=merged.at(-1);if(last&&r.start-last.end<=.13)last.end=r.end;else merged.push({...r});}
 return merged;
}

export function detectCandidates(overview,repeats=[]){
 const {duration,frames}=overview;
 if(!Number.isFinite(duration)||duration<=0||duration>720||!Array.isArray(frames)||!frames.length||frames.length>720)throw RangeError("Invalid overview");
 let previous=0;
 for(const f of frames){if(!f||!Number.isFinite(f.start)||!Number.isFinite(f.end)||Math.abs(f.start-previous)>1e-6||f.end<=f.start||f.end>duration+1e-6||f.end-f.start>1.000001)throw RangeError("Invalid feature timebase");previous=f.end;}
 if(Math.abs(previous-duration)>1e-6)throw RangeError("Incomplete overview");
 const result=[],lastByType={};
 const add=(type,start,end,evidence,spacing=3)=>{if(end<=start||result.length>=250||start-(lastByType[type]??-Infinity)<spacing)return;result.push(cue(type,start,end,evidence));lastByType[type]=start;};
 const valid=f=>f&&Number.isFinite(f.rmsDbfs)&&f.rmsDbfs>-90&&Array.isArray(f.bands)&&Number.isFinite(f.bands[0])&&f.bands[0]>=0&&f.bands[0]<=1&&Number.isFinite(f.centroidHz)&&f.centroidHz>=0;
 const avg=(a,fn)=>a.reduce((s,f)=>s+fn(f),0)/a.length;
 for(let i=3;i+3<=frames.length;i++){
  const before=frames.slice(i-3,i),after=frames.slice(i,i+3);if([...before,...after].some(f=>!valid(f)))continue;
  const bass=avg(after,f=>f.bands[0])-avg(before,f=>f.bands[0]),db=avg(after,f=>f.rmsDbfs)-avg(before,f=>f.rmsDbfs);
  if(bass>=.18&&db>=5)add("bass-return",frames[i].start,frames[i].end,"Low-band share +"+Math.round(bass*100)+" points, RMS +"+db.toFixed(1)+" dB (3 s before/after).",6);
  if(bass<=-.16&&db<=-6)add("breakdown",frames[i].start,frames[i].end,"Low-band share "+Math.round(bass*100)+" points, RMS "+db.toFixed(1)+" dB; contrast-fall hypothesis.",6);
 }
 for(let i=0;i+5<=frames.length;i++){
  const chunk=frames.slice(i,i+5);if(chunk.some(f=>!valid(f)))continue;
  const a=chunk[0].centroidHz,b=chunk.at(-1).centroidHz,ups=chunk.slice(1).filter((f,j)=>f.centroidHz>chunk[j].centroidHz+15).length;
  if(ups>=3&&b-a>500&&b>1.55*Math.max(a,100)){add("riser",chunk[0].start,chunk.at(-1).end,"Spectral-centroid rise "+Math.round(a)+" → "+Math.round(b)+" Hz over five frames.",5);i+=3;}
 }
 const wave=Array.isArray(overview.wave)?overview.wave:[];
 const peak=f=>Math.max(Math.abs(f.min),Math.abs(f.max));
 for(let i=1;i+1<wave.length&&result.length<250;i++){
  if(!Number.isFinite(peak(wave[i]))||peak(wave[i])>.002||peak(wave[i-1])<.08)continue;
  let j=i;while(j+1<wave.length&&peak(wave[j+1])<=.002)j++;
  if(j+1<wave.length&&peak(wave[j+1])>=.08&&wave[j].end-wave[i].start<=.25)add("gap",wave[i].start,wave[j].end,"Near-silent interval between active waveform bins; intentional edit not established.",1);
  i=j;
 }
 return validateEvents(duration,[...result,...repeats].sort((a,b)=>a.start-b.start||a.type.localeCompare(b.type)).slice(0,350));
}

export function model(duration,events,options={}){
 validateEvents(duration,events);
 const {window,budget,recovery,sensitivity,includeCandidates}={...DEFAULTS,...options};
 if(!Number.isFinite(window)||window<10||window>300||!Number.isInteger(budget)||budget<1||budget>20||!Number.isFinite(recovery)||recovery<1||recovery>60||!Number.isFinite(sensitivity)||sensitivity<0||sensitivity>2||typeof includeCandidates!=="boolean")throw RangeError("Invalid scenario settings");
 const weights={};for(const [k,v] of Object.entries(TYPES)){const w=options.weights?.[k]??v.weight;if(!Number.isFinite(w)||w< -1||w>1)throw RangeError("Invalid technique preference");weights[k]=w;}
 const active=events.filter(e=>e.status==="confirmed"||(includeCandidates&&e.status==="candidate")).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
 const types=Object.keys(TYPES),summary=types.map(type=>{
  const a=active.filter(e=>e.type===type),intervals=[];
  for(const e of a){const last=intervals.at(-1);if(last&&e.start<=last.end)last.end=Math.max(last.end,e.end);else intervals.push({start:e.start,end:e.end});}
  return {type,count:a.length,perMinute:a.length*60/duration,coverage:intervals.reduce((s,e)=>s+e.end-e.start,0)/duration,medianSpacing:median(a.slice(1).map((e,i)=>e.start-a[i].start))};
 });
 const overlaps=[];
 for(const a of active.filter(e=>e.type==="mc"))for(const b of active.filter(e=>["vocal","vocalChop"].includes(e.type))){const start=Math.max(a.start,b.start),end=Math.min(a.end,b.end);if(end>start&&overlaps.length<200)overlaps.push({start,end,mcId:a.id,vocalId:b.id});}
 const points=Array.from({length:Math.floor(duration)+1},(_,i)=>i);if(duration%1!==0)points.push(duration);
 const curve=[];
 for(const time of points){
  const counts=Object.fromEntries(types.map(k=>[k,0]));
  for(const e of active)if(e.start<=time&&e.start>time-window)counts[e.type]++;
  const reviewTypes=types.filter(k=>counts[k]>budget),variety=types.filter(k=>counts[k]>0).length;
  let supportive=0,sensitive=0,hasEvidence=false;
  for(const e of active){if(e.start>time||time-e.end>recovery*4)continue;hasEvidence=true;const env=Math.exp(-Math.max(0,time-e.end)/recovery),value=weights[e.type]*12*env,excess=Math.max(0,(counts[e.type]-budget)/budget);supportive+=value;sensitive+=value-12*sensitivity*Math.min(2,excess)*env;}
  curve.push({time,counts,variety,reviewTypes,supportive:hasEvidence?clamp(supportive,-100,100):null,sensitive:hasEvidence?clamp(sensitive,-100,100):null});
 }
 return {modelVersion:"technique-scenario-v1",settings:{window,budget,recovery,sensitivity,includeCandidates,weights},summary,curve,overlaps,modeledCount:active.length};
}
