// Tests the real Vite production bundle under its Pages subpath.
import assert from "node:assert/strict";
import http from "node:http";
import { createReadStream } from "node:fs";
import { mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
const root=path.resolve("dist"), prefix="/CrowdRead/";
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,"http://localhost");
    if(!u.pathname.startsWith(prefix)){res.writeHead(404).end();return;}
    const relative=decodeURIComponent(u.pathname.slice(prefix.length))||"index.html";
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep)||(await stat(file)).isDirectory()){res.writeHead(404).end();return;}
    res.writeHead(200,{"Content-Type":types[path.extname(file)]??"application/octet-stream"});createReadStream(file).pipe(res);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
function fixture(){
  const rate=22050,seconds=8,channels=2,n=rate*seconds,buf=Buffer.alloc(44+n*channels*2);
  buf.write("RIFF",0);buf.writeUInt32LE(buf.length-8,4);buf.write("WAVEfmt ",8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(channels,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*channels*2,28);buf.writeUInt16LE(channels*2,32);buf.writeUInt16LE(16,34);buf.write("data",36);buf.writeUInt32LE(n*channels*2,40);
  for(let i=0;i<n;i++){const t=i/rate,v=t<2?Math.round(12000*Math.sin(2*Math.PI*100*t)):t<4?0:Math.round(14000*Math.sin(2*Math.PI*1000*t));buf.writeInt16LE(v,44+i*4);buf.writeInt16LE(t<2?-v:v,46+i*4);}
  return {name:"fixture <mix>.wav",mimeType:"audio/wav",buffer:buf};
}
try{
  browser=await chromium.launch({headless:true,args:["--autoplay-policy=no-user-gesture-required"]});
  const context=await browser.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
  const page=await context.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url())});
  await page.goto(origin+prefix);
  await page.waitForFunction(()=>document.querySelectorAll("#research-results article").length===7);
  assert.match(await page.locator("#research-results").innerText(),/70\.2%/);
  assert.match(await page.locator("#research-results").innerText(),/33\.5%/);
  assert.match(await page.locator("#research-results").innerText(),/27\.1%/);
  assert.match(await page.locator("#research-limit").innerText(),/170 DnB tracks/);
  assert.match(await page.locator("#research-limit").innerText(),/no two-track DnB comparison/);
  assert.equal(await page.locator("#visual-mode option").count(),6);
  // Workspace foundation: native controls, disclosure, persistence and responsive reflow.
  await page.locator("#workspace-theme").selectOption("light");
  assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
  await page.locator("#library-width").selectOption("wide");
  await page.locator("#library-toggle").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#library-toggle").getAttribute("aria-expanded"),"false");
  assert.ok(await page.locator("#library-panel").isHidden());
  assert.equal(await page.evaluate(()=>document.activeElement.id),"library-toggle");
  await page.reload();
  assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
  assert.equal(await page.locator("#library-width").inputValue(),"wide");
  assert.ok(await page.locator("#library-panel").isHidden());
  await page.locator("#library-toggle").click();
  await page.locator("#library-width").selectOption("standard");
  await page.locator("#inspector-toggle").click();
  assert.ok(await page.locator("#inspector-panel").isHidden());
  await page.locator("#inspector-toggle").click();
  for(const theme of ["contrast","color-safe","dark"]){
    await page.locator("#workspace-theme").selectOption(theme);
    assert.equal(await page.locator("html").getAttribute("data-theme"),theme);
    assert.match(await page.locator("#preference-state").innerText(),/saved locally/);
  }
  await page.setViewportSize({width:320,height:720});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"320px workspace must reflow");
  await page.setViewportSize({width:1366,height:900});
  await page.locator("#file").setInputFiles(fixture());
  await page.waitForFunction(()=>document.getElementById("status").textContent.startsWith("Analysis complete"),{},{timeout:30000});
  assert.match(await page.locator("#status").innerText(),/fixture <mix>\.wav/);
  assert.equal(await page.locator("#analysis-progress").getAttribute("value"),"100");
  assert.match(await page.locator("#analysis-stage").innerText(),/Complete/);
  assert.match(await page.locator("#project-state").innerText(),/session only/);
  assert.ok(await page.locator("#preview").isVisible());
  // Phase 1 integration: both new panels use the real decoded source clock.
  assert.match(await page.locator("#structure-status").innerText(),/tentative sections/);
  assert.ok(await page.locator("#structure-segments tr").count()>0);
  await page.locator("#structure-time").evaluate(el=>{el.value="5";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.locator("#structure-add").click();
  assert.match(await page.locator("#structure-drops").innerText(),/5\.0 s[\s\S]*manual/);
  const structureDownload=page.waitForEvent("download");await page.locator("#structure-export").click();
  const structureSaved=JSON.parse(await readFile(await (await structureDownload).path(),"utf8"));
  assert.equal(structureSaved.modelVersion,"structure-tension-v1");assert.equal(structureSaved.features.length,8);
  assert.equal(structureSaved.curve[2].tension,null);assert.ok(structureSaved.drops.some(d=>d.timeSec===5&&d.source==="manual"));
  assert.ok(!Object.hasOwn(structureSaved,"filename"));
  await page.locator("#structure-drops").getByRole("button",{name:"Exclude",exact:true}).first().click();
  assert.match(await page.locator("#structure-drops").innerText(),/excluded/);
  await page.locator("#structure-reset").click();
  assert.ok(!(await page.locator("#structure-drops").innerText()).includes("manual"));
  // Confirmed technique annotation changes the graph/export; reject excludes it.
  await page.locator("#tech-type").selectOption("mc");await page.locator("#tech-start").fill("4");await page.locator("#tech-end").fill("5");await page.locator("#tech-add").click();
  assert.match(await page.locator("#tech-status").innerText(),/1 confirmed/);
  await page.locator("#tech-filter").selectOption("mc");
  await page.locator("#tech-inspect").evaluate(el=>{el.value="4";el.dispatchEvent(new Event("input",{bubbles:true}));});
  assert.match(await page.locator("#tech-readout").innerText(),/1 recent MC/);
  const techDownload=page.waitForEvent("download");await page.locator("#tech-export").click();
  const techSaved=JSON.parse(await readFile(await (await techDownload).path(),"utf8"));
  assert.equal(techSaved.modeledCount,1);assert.equal(techSaved.summary.find(s=>s.type==="mc").count,1);assert.ok(!Object.hasOwn(techSaved,"filename"));
  const manualRow=page.locator("#tech-events tr").filter({hasText:"DJ annotation"});await manualRow.getByRole("button",{name:"Reject",exact:true}).click();
  assert.match(await page.locator("#tech-status").innerText(),/0 confirmed/);

  assert.ok(await page.locator("#tech-add").isEnabled(),"Technique review still receives analysis results");
  assert.ok(await page.locator("#tech-chart").isVisible());
  assert.ok(parseFloat(await page.locator("#bass-value").innerText())>90);
  async function seek(v){await page.locator("#visual-time").evaluate((el,x)=>{el.value=String(x);el.dispatchEvent(new Event("input",{bubbles:true}));},v);}
  await seek(2.5);await page.waitForFunction(()=>document.querySelector("#rms-value").textContent==="Silence");
  assert.equal(await page.locator("#bass-value").innerText(),"Unknown");
  await seek(5);await page.waitForFunction(()=>parseFloat(document.querySelector("#brightness-value").textContent)>900);
  const modes=["line","area","bars","heatmap","waveform","table"];
  for(const mode of modes){
    await page.locator("#visual-mode").selectOption(mode);
    if(mode==="table"){assert.equal(await page.locator("#frame-table tbody tr").count(),8);assert.ok(await page.locator("#frame-table").isVisible());}
    else {assert.ok(await page.locator("#wave").isVisible());const pixels=await page.locator("#wave").evaluate(c=>{const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<a.length;i+=4)if(a[i+1]>150||a[i]>150)n++;return n});assert.ok(pixels>100,"Expected drawn data in "+mode);}
  }
  // Full set uses the exact locally decoded source frames. Repeat one track, then add another import.
  await page.locator("#plan-add").click();
  await page.locator("#plan-add").click();
  assert.equal(await page.locator("#plan-count").innerText(),"2");
  assert.equal(await page.locator("#plan-duration").innerText(),"0:16");
  async function editPlan(label,value){const el=page.getByLabel(label,{exact:true});await el.fill(String(value));await el.press("Tab");}
  await editPlan("Track 1 Cue out (s)",6);
  await editPlan("Track 2 Incoming overlap (s)",2);
  await editPlan("Track 2 Playback rate",2);
  assert.equal(await page.locator("#plan-duration").innerText(),"0:08");
  assert.match(await page.locator("#plan-transitions").innerText(),/100\.0% known overlap/);
  assert.equal(await page.locator("#plan-transitions tbody tr").count(),3);
  await page.locator("#brightness-ref").selectOption({index:1});
  assert.match(await page.locator("#brightness-status").innerText(),/Known .*8.00 s/);
  assert.equal(await page.locator("#brightness-results tbody tr").count(),4);
  assert.ok(await page.locator("#plan-transitions button").count()>0);
  await page.locator("#plan-transitions button").first().click();
  assert.equal(await page.locator("#plan-active article").count(),2);

  await page.locator("#plan-time").evaluate(el=>{el.value="5";el.dispatchEvent(new Event("input",{bubbles:true}));});
  assert.equal(await page.locator("#plan-active article").count(),2);
  assert.match(await page.locator("#plan-active").innerText(),/source 5 s/);
  for(const view of ["timeline","level","heatmap","table"]){
    await page.locator("#plan-mode").selectOption(view);
    if(view==="table"){assert.equal(await page.locator("#plan-table tbody tr").count(),2);assert.ok(await page.locator("#plan-table").isVisible());}
    else {assert.ok(await page.locator("#plan-chart").isVisible());const bright=await page.locator("#plan-chart").evaluate(c=>{let a=c.getContext("2d").getImageData(0,0,c.width,c.height).data,n=0;for(let i=0;i<a.length;i+=4)if(a[i]>150||a[i+1]>150)n++;return n;});assert.ok(bright>100);}
  }
  await page.getByLabel("Lock track 2",{exact:true}).check();
  assert.ok(await page.getByLabel("Remove track 1",{exact:true}).isDisabled());
  await page.getByLabel("Lock track 2",{exact:true}).uncheck();
  // Actual offline A/B render from explicit local re-link, then invalidate on edits.
  const modified=fixture();modified.buffer[modified.buffer.length-1]^=1;
  await page.locator("#audition-a").setInputFiles(modified);
  await page.locator("#audition-b").setInputFiles(fixture());
  await page.locator("#audition-render").click();
  await page.waitForFunction(()=>document.querySelector("#audition-status").textContent.includes("SHA-256 does not match"));
  assert.ok(await page.locator("#audition-results").isHidden());
  await page.locator("#audition-a").setInputFiles(fixture());
  await page.locator("#audition-b").setInputFiles(fixture());
  await page.locator("#audition-curve").selectOption("equal-power");
  await page.locator("#audition-deck-0-low").fill("-12");await page.locator("#audition-deck-0-low").press("Tab");
  await page.locator("#audition-render").click();
  await page.waitForFunction(()=>!document.querySelector("#audition-results").hidden);
  assert.match(await page.locator("#audition-metrics").innerText(),/samples above full scale/);
  assert.equal(await page.locator("#audition-spectrum table").first().locator("tbody tr").count(),9);
  assert.match(await page.locator("#audition-spectrum").innerText(),/excerpt time covered/);
  await page.locator("#audition-spectrum summary").click();
  assert.ok(await page.locator("#audition-spectrum table").last().isVisible());
  assert.match(await page.locator("#audition-status").innerText(),/Both source SHA-256 hashes match/);
  assert.ok((await page.locator("#audition-original").getAttribute("src")).startsWith("blob:"));
  await page.locator("#audition-offset").fill("1");await page.locator("#audition-offset").press("Tab");
  assert.ok(await page.locator("#audition-results").isHidden());
  assert.equal(await page.locator("#audition-original").getAttribute("src"),null);
  assert.equal(await page.locator("#audition-spectrum table").count(),0);
  await page.locator("#audition-clear").click();
  assert.ok(await page.locator("#audition-render").isDisabled());
  const planDownload=page.waitForEvent("download");await page.locator("#plan-export").click();
  const planReport=JSON.parse(await readFile(await (await planDownload).path(),"utf8"));
  assert.equal(planReport.occurrences.length,2);assert.equal(planReport.durationSec,8);assert.equal(planReport.timelineKind,"planned-source-only");assert.ok(!("frames" in planReport.occurrences[0]));
  await page.locator("#plan-snapshot-panel summary").click();
  assert.ok(await page.locator("#plan-snapshot-save").isDisabled());
  await page.locator("#plan-snapshot-preview").click();
  const snapshotPreview=await page.locator("#plan-snapshot-text").inputValue();
  const snapshot=JSON.parse(snapshotPreview);
  assert.equal(snapshot.kind,"crowdread-anonymous-set-snapshot");assert.equal(snapshot.durationSec,8);
  assert.deepEqual(snapshot.occurrences.map(x=>x.track),[1,1]);assert.doesNotMatch(snapshotPreview,/fixture|sourceHash|assetId|frames/);
  const snapshotDownload=page.waitForEvent("download");await page.locator("#plan-snapshot-save").click();
  const savedSnapshot=await snapshotDownload;assert.equal(savedSnapshot.suggestedFilename(),"crowdread-anonymous-snapshot.json");
  assert.equal(await readFile(await savedSnapshot.path(),"utf8"),snapshotPreview);
  assert.ok(await page.locator("#plan-snapshot-save").isDisabled());
  await page.locator("#plan-snapshot-open").setInputFiles({name:"snapshot.json",mimeType:"application/json",buffer:Buffer.from(snapshotPreview)});
  await page.waitForFunction(()=>document.querySelector("#plan-snapshot-status").textContent.startsWith("Received timing snapshot"));
  assert.equal(await page.locator("#plan-snapshot-text").inputValue(),snapshotPreview);assert.equal(await page.locator("#plan-count").innerText(),"2");assert.ok(await page.locator("#plan-snapshot-save").isDisabled());
  await page.locator("#plan-snapshot-open").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await page.waitForFunction(()=>document.querySelector("#plan-snapshot-status").textContent.startsWith("Snapshot not opened"));
  assert.equal(await page.locator("#plan-snapshot-text").inputValue(),"");
  await page.locator("#plan-snapshot-preview").click();
  const cueDownload=page.waitForEvent("download");await page.locator("#plan-cues").click();
  const cue=await cueDownload;assert.equal(cue.suggestedFilename(),"crowdread-cue-sheet.html");
  const cueText=await readFile(await cue.path(),"utf8");
  assert.match(cueText,/Anonymized track labels/);assert.ok(!cueText.includes("fixture"));assert.equal(cueText.split("<td>Track 1</td>").length,3);
  await page.locator("#plan-cue-names").check();
  assert.match(await page.locator("#plan-cue-privacy").innerText(),/may identify/);
  const namedCueDownload=page.waitForEvent("download");await page.locator("#plan-cues").click();
  const namedCue=await readFile(await (await namedCueDownload).path(),"utf8");
  assert.ok(namedCue.includes("fixture &lt;mix&gt;.wav"));assert.ok(!namedCue.includes("fixture <mix>.wav"));
  assert.ok(!(await page.locator("#plan-cue-names").isChecked()));
  // Exercise the downloaded document's real print styles, not just HTML text.
  const printPage=await context.newPage();
  try {
    await printPage.setContent(cueText);
    assert.match(await printPage.locator(".screen").innerText(),/Turn off browser headers and footers/);
    await printPage.emulateMedia({media:"print"});
    assert.ok(await printPage.locator(".screen").isHidden());
    const ratio=await printPage.locator("thead th:nth-child(2)").evaluate(el=>el.getBoundingClientRect().width/el.closest("table").getBoundingClientRect().width);
    assert.ok(ratio>=.33&&ratio<=.39,"print track column must reserve room for labels");
    const pdf=await printPage.pdf({preferCSSPageSize:true,displayHeaderFooter:false});
    assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
  }finally{await printPage.close();}

  const projectDownload=page.waitForEvent("download");await page.locator("#plan-save").click();
  const projectPath=await (await projectDownload).path();
  const projectText=await readFile(projectPath,"utf8"),project=JSON.parse(projectText);
  assert.equal(project.kind,"crowdread-set-project");assert.equal(project.assets.length,1);
  assert.equal(project.occurrences.length,2);assert.ok(project.assets[0].overview.frames.length>0);
  assert.equal(project.schemaVersion,4);assert.equal(project.treatments.length,1);assert.equal(project.treatments[0].treatment.curve,"equal-power");assert.equal(project.treatments[0].treatment.decks[0].low,-12);assert.match(project.assets[0].sourceHash,/^[0-9a-f]{64}$/);assert.equal(project.assets[0].overview.bandProfile.version,"hann-band-power-v1");
  assert.match(await page.locator("#plan-transitions").innerText(),/Quarter-second Hann-window band power/);
  await page.locator("#plan-open").setInputFiles({name:"broken.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await page.waitForFunction(()=>document.querySelector("#plan-status").textContent.startsWith("Project not restored"));
  assert.equal(await page.locator("#plan-count").innerText(),"2");
  await page.locator("#plan-cue-names").check();
  page.once("dialog",d=>d.accept());await page.locator("#plan-clear").click();
  assert.ok(await page.locator("#plan-snapshot-save").isDisabled());assert.ok(await page.locator("#plan-snapshot-preview").isDisabled());assert.equal(await page.locator("#plan-snapshot-text").inputValue(),"");
  assert.equal(await page.locator("#plan-count").innerText(),"0");assert.ok(await page.locator("#plan-cues").isDisabled());assert.ok(!(await page.locator("#plan-cue-names").isChecked()));
  await page.locator("#plan-open").setInputFiles({name:"saved.json",mimeType:"application/json",buffer:Buffer.from(projectText)});
  await page.waitForFunction(()=>document.querySelector("#plan-status").textContent.includes("Project restored"));
  assert.equal(await page.locator("#audition-curve").inputValue(),"equal-power");assert.equal(await page.locator("#audition-deck-0-low").inputValue(),"-12");
  await page.waitForFunction(()=>document.querySelector("#plan-status").textContent.startsWith("Project restored"));
  assert.equal(await page.locator("#plan-count").innerText(),"2");assert.equal(await page.locator("#plan-duration").innerText(),"0:08");
  assert.match(await page.locator("#plan-rows").innerText(),/Imported measurements · unverified/);
  assert.match(await page.locator("#plan-transitions").innerText(),/Imported measurements · unverified/);
  await page.locator("#plan-time").evaluate(el=>{el.value="5";el.dispatchEvent(new Event("input",{bubbles:true}));});
  assert.equal(await page.locator("#plan-active article").count(),2);

  await page.locator("#plan-mode").selectOption("heatmap");
  await page.locator("#plan-play").click();await page.waitForFunction(()=>Number(document.querySelector("#plan-time").value)>5.1);
  await page.locator("#plan-play").click();
  await page.locator("#visual-mode").selectOption("heatmap");
  await mkdir("qa-artifacts",{recursive:true});await page.screenshot({path:"qa-artifacts/desktop-heatmap.png",fullPage:true,animations:"disabled"});
  await page.locator("#rating-note").fill("Reference listening observation");
  await page.locator("#record-rating").click();assert.equal(await page.locator("#ratings-list tr").count(),1);
  const downloaded=page.waitForEvent("download");await page.locator("#export-ratings").click();const download=await downloaded;
  const saved=JSON.parse(await readFile(await download.path(),"utf8"));assert.equal(saved.observations.length,1);assert.equal(saved.observations[0].trackName,"fixture <mix>.wav");assert.equal(saved.observations[0].note,"Reference listening observation");assert.ok(Math.abs(saved.observations[0].timeSec-5)<0.1);
  await seek(0);await page.locator("#preview").evaluate(a=>a.play());await page.waitForFunction(()=>document.querySelector("#preview").currentTime>0.4);await page.locator("#preview").evaluate(a=>a.pause());assert.ok(Number(await page.locator("#visual-time").inputValue())>0);
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:"reduce"});await page.locator("#visual-mode").selectOption("waveform");assert.equal(await page.locator("#wave").evaluate(e=>getComputedStyle(e).animationName),"none");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"Mobile layout must not overflow horizontally");
  await page.screenshot({path:"qa-artifacts/mobile-waveform.png",fullPage:true,animations:"disabled"});
  await page.locator("#cancel").click();assert.equal(await page.locator("#rms-value").innerText(),"—");assert.ok(await page.locator("#preview").isHidden());assert.ok(await page.locator("#visual-time").isDisabled());assert.ok(await page.locator("#structure-time").isDisabled());assert.ok(await page.locator("#tech-inspect").isDisabled());assert.equal(await page.locator("#structure-segments tr").count(),0);assert.equal(await page.locator("#plan-count").innerText(),"2");assert.ok(await page.locator("#plan-add").isDisabled());
  await page.locator("#file").setInputFiles({name:"bad.wav",mimeType:"audio/wav",buffer:Buffer.from("not a wave")});await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Unable to analyse file"));
  assert.match(await page.locator("#analysis-stage").innerText(),/Failed/);
  assert.ok(await page.locator("#retry-analysis").isEnabled());
  await page.locator("#retry-analysis").click();
  await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Unable to analyse file"));
  assert.ok(await page.locator("#retry-analysis").isEnabled());
  assert.equal(external.length,0,"No external network requests: "+external.join(", "));
  assert.deepEqual(errors,[],"No browser runtime or CSP errors");
  console.log("PASS: production subpath, 6 chart types, antiphase/silence/tone data, playback, feedback export, mobile, reduced motion, clear, malformed audio, no external requests");
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
