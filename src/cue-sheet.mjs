// Render an inert, local print document from the validated set-plan snapshot.
export function renderCueSheet(plan,{includeNames=false,buildRevision=null}={}){
  if(!plan||!Array.isArray(plan.spans)||plan.spans.length<1||plan.spans.length>50)throw new RangeError("A nonempty set plan is required");
  if(typeof includeNames!=="boolean")throw new RangeError("Invalid label disclosure choice");
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const sec=v=>{if(!Number.isFinite(v)||v<0)throw new RangeError("Invalid cue-sheet time");return String(Number(v.toFixed(6)));};
  const aliases=new Map();
  const rows=plan.spans.map((s,i)=>{
    if(!aliases.has(s.assetId))aliases.set(s.assetId,"Track "+(aliases.size+1));
    const name=includeNames?s.name:aliases.get(s.assetId);
    const values=[i+1,name,sec(s.start),sec(s.end),sec(s.cueIn),sec(s.cueOut),sec(s.rate),sec(s.overlap),s.locked?"Yes":"No"];
    return "<tr>"+values.map((v,k)=>k===0?'<th scope="row">'+esc(v)+"</th>":"<td>"+esc(v)+"</td>").join("")+"</tr>";
  }).join("\n");
  const revision=typeof buildRevision==="string"&&/^[a-f0-9]{40}$/.test(buildRevision)?buildRevision:"Unavailable (unbound build)";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>CrowdRead — planned cue sheet</title>
<style>
*{box-sizing:border-box}body{font:14px/1.45 system-ui,sans-serif;color:#151515;background:#fff;max-width:1100px;margin:24px auto;padding:0 16px}h1{font-size:1.55rem}p{overflow-wrap:anywhere}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{border:1px solid #777;padding:.35rem;text-align:left;vertical-align:top;overflow-wrap:anywhere}thead{background:#eee}td:nth-child(2){min-width:7rem;max-width:18rem}@page{margin:12mm;size:landscape}@media print{body{margin:0;padding:0;font-size:10pt;max-width:none}.scroll{overflow:visible}table{table-layout:fixed}th:nth-child(1){width:4%}th:nth-child(2){width:36%}td:nth-child(2){min-width:0;max-width:none;font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}.screen{display:none}}
</style></head><body>
<h1>CrowdRead — planned cue sheet</h1>
<p>${plan.spans.length} occurrences · ${sec(plan.duration)} s total · ${sec(plan.overlapSec)} s overlapping. Times are seconds; source cues and set positions are distinct.</p>
<p>${includeNames?"Display labels included by explicit choice; keep this document private if they identify recordings.":"Anonymized track labels; repeated recordings retain their local alias."}</p>
<p>Planned source timing only, not performed cues or a rendered mix. BPM, key, drop markers, and notes are unavailable in the current set-plan snapshot; no values are inferred. Times shown to six decimal places. Application revision: ${esc(revision)}.</p>
<p class="screen">Use your browser's Print command to print or save as PDF. Turn off browser headers and footers before sharing: they may include the local file location. Check the preview for unwanted information.</p>
<div class="scroll"><table><caption>Occurrence cue times and incoming overlaps</caption><thead><tr><th scope="col">#</th><th scope="col">Track</th><th scope="col">Set start (s)</th><th scope="col">Set end (s)</th><th scope="col">Source in (s)</th><th scope="col">Source out (s)</th><th scope="col">Rate ×</th><th scope="col">Overlap (s)</th><th scope="col">Locked</th></tr></thead><tbody>${rows}</tbody></table></div>
</body></html>`;
}
