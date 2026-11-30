// Synthetic codec qualification. No external runtime requests.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createReadStream} from "node:fs";
import {mkdtemp,mkdir,readFile,writeFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import http from "node:http";
import {chromium,firefox,webkit} from "playwright";
const engine=process.argv[2],engines={chromium,firefox,webkit};
assert.ok(Object.hasOwn(engines,engine));
const variants=[
 ["wav16","wav","audio/wav","pcm_s16le",[],44100,2],
 ["wav24","wav","audio/wav","pcm_s24le",[],48000,1],
 ["wavfloat","wav","audio/wav","pcm_f32le",[],48000,2],
 ["mp3-cbr","mp3","audio/mpeg","libmp3lame",["-b:a","128k"],44100,2],
 ["mp3-vbr","mp3","audio/mpeg","libmp3lame",["-q:a","3"],48000,1],
 ["flac16","flac","audio/flac","flac",["-sample_fmt","s16"],44100,1],
 ["flac24","flac","audio/flac","flac",["-sample_fmt","s32","-bits_per_raw_sample","24"],48000,2],
 ["vorbis","ogg","audio/ogg","libvorbis",["-q:a","4"],44100,2],
 ["opus","opus","audio/ogg","libopus",["-b:a","96k"],48000,1],
 ["vorbis-oga","oga","audio/ogg","libvorbis",["-q:a","4","-f","ogg"],48000,1],
 ["wav16-mono","wav","audio/wav","pcm_s16le",[],32000,1],
 ["wav24-stereo","wav","audio/wav","pcm_s24le",[],96000,2],
 ["mp3-cbr-low","mp3","audio/mpeg","libmp3lame",["-b:a","64k"],24000,1],
 ["mp3-vbr-stereo","mp3","audio/mpeg","libmp3lame",["-q:a","3"],44100,2],
 ["flac16-stereo","flac","audio/flac","flac",["-sample_fmt","s16"],48000,2],
 ["flac24-mono","flac","audio/flac","flac",["-sample_fmt","s32","-bits_per_raw_sample","24"],44100,1],
 ["opus-stereo","opus","audio/ogg","libopus",["-b:a","96k"],48000,2],
 ["vorbis-mono","ogg","audio/ogg","libvorbis",["-q:a","4"],32000,1],
];
const root=path.resolve("dist"),prefix="/CrowdRead/",fixtures=await mkdtemp(path.join(tmpdir(),"crowdread-codecs-"));
const output=path.resolve("qa-artifacts","codec-"+engine+".json"),results=[];
const report={engine,platform:process.platform,architecture:process.arch,source:"Generated 4-second 440 Hz sine; not real music",variants:results};
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,"http://localhost");
  if(!u.pathname.startsWith(prefix)){res.writeHead(404).end();return;}
  const file=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length))||"index.html");
  if(!file.startsWith(root+path.sep)||(await stat(file)).isDirectory()){res.writeHead(404).end();return;}
  res.writeHead(200,{"Content-Type":mime[path.extname(file)]??"application/octet-stream"});
  createReadStream(file).pipe(res);
 }catch{res.writeHead(404).end();}
});
let browser;
try{
 await mkdir(path.dirname(output),{recursive:true});
 const version=spawnSync("ffmpeg",["-version"],{encoding:"utf8"});
 assert.equal(version.status,0,version.stderr);report.ffmpeg=version.stdout.split("\n")[0];
 for(const [id,ext,type,codec,options,rate,channels] of variants){
  const filename=path.join(fixtures,id+"."+ext);
  const x=spawnSync("ffmpeg",["-hide_banner","-loglevel","error","-nostdin","-f","lavfi","-i","sine=frequency=440:sample_rate="+rate+":duration=4","-ac",String(channels),"-c:a",codec,...options,"-y",filename],{encoding:"utf8",timeout:30000});
  assert.equal(x.status,0,id+" generation: "+x.stderr);
 }
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 browser=await engines[engine].launch();report.browserVersion=browser.version();
 const context=await browser.newContext({acceptDownloads:true});
 const external=[];await context.route("**/*",route=>{
  const url=route.request().url();
  if(/^https?:/.test(url)&&!url.startsWith(origin+"/")){external.push(url);return route.abort();}
  return route.continue();
 });
 for(const [id,ext,type,codec,options,rate,channels] of variants){
  const item={id,codec,rate,channels,native:"unknown",app:"not-run",preview:"not-run",relink:"not-run"};
  results.push(item);
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(origin+prefix);
   const buffer=await readFile(path.join(fixtures,id+"."+ext)),file={name:id+"."+ext,mimeType:type,buffer};
   const probe=await page.evaluate(async bytes=>{
    const out={};
    for(const rate of [22050,44100]){
     try{
      const ctx=new OfflineAudioContext(1,1,rate);
      const b=await ctx.decodeAudioData(Uint8Array.from(bytes).buffer);
      let peak=0;for(const n of b.getChannelData(0))peak=Math.max(peak,Math.abs(n));
      out[rate]={duration:b.duration,channels:b.numberOfChannels,rate:b.sampleRate,peak};
     }catch(e){out[rate]={error:String(e)};}
    }return out;
   },Array.from(buffer));
   item.probe=probe;item.native=probe[22050].error?"unsupported":"decoded";
   await page.locator("#file").setInputFiles(file);
   await page.waitForFunction(()=>/^(Analysis complete|Unable to analyse file|Analysis failed|Analysis worker failed)/.test(document.querySelector("#status").textContent),{},{timeout:30000});
   item.status=await page.locator("#status").innerText();
   if(item.native==="unsupported"){
    assert.match(item.status,/^Unable to analyse file/);
    assert.ok(await page.locator("#retry-analysis").isEnabled());
    item.app="unsupported-reported";
   }else{
    for(const rate of [22050,44100]){const p=probe[rate];if(!p.error){assert.ok(Math.abs(p.duration-4)<.1,id+" duration");assert.equal(p.channels,channels);assert.equal(p.rate,rate);assert.ok(p.peak>.02&&p.peak<.5);}}
    assert.match(item.status,/^Analysis complete/);
    assert.equal(await page.locator("#analysis-progress").getAttribute("value"),"100");
    item.app="analyzed";
    const expectedHint=id.startsWith("wav")?(id==="wavfloat"?"WAV / IEEE float":"WAV / PCM"):id.startsWith("mp3")?"MPEG audio / MP3":id.startsWith("flac")?"FLAC / FLAC":id.startsWith("opus")?"Ogg / Opus":"Ogg / Vorbis";
    item.headerHint=await page.locator("#duration").innerText();
    assert.ok(item.headerHint.includes("Header hint: "+expectedHint),id+" "+item.headerHint);
    const preview=await page.locator("#preview").evaluate(async el=>{
     const started=performance.now();
     // Slow metadata is not proof of an unsupported codec. Keep the mandatory
     // playback gate, but distinguish media errors from bounded wait timeouts.
     const wait=async(predicate,events,ms)=>{
      if(predicate())return;
      await new Promise(resolve=>{
       const done=()=>{clearTimeout(timer);for(const event of events)el.removeEventListener(event,check);resolve();};
       const check=()=>{if(predicate())done();};
       const timer=setTimeout(done,ms);
       for(const event of events)el.addEventListener(event,check);
       check();
      });
     };
     await wait(()=>document.querySelector("#preview-status").textContent.startsWith("Local preview unavailable")||(el.readyState>=1&&Number.isFinite(el.duration)),["loadedmetadata","durationchange","loadeddata","error"],20000);
     const state=()=>({readyState:el.readyState,networkState:el.networkState,errorCode:el.error?.code??null,elapsedMs:Math.round(performance.now()-started)});
     if(el.error||el.readyState<1||!Number.isFinite(el.duration))return {error:el.error?.message|| (el.error?"media error":"metadata timeout"),...state()};
     el.currentTime=1.5;
     await wait(()=>el.error||!el.seeking,["seeked","error"],10000);
     if(el.error)return {error:el.error.message||"media error during seek",...state()};
     return {duration:el.duration,time:el.currentTime,seeking:el.seeking,...state()};
    });
    item.preview=preview.error?(preview.errorCode===4?"unsupported":"failed"):"seeked";item.previewEvidence=preview;item.previewSource=await page.locator("#preview-status").innerText();
    if(!preview.error){assert.ok(Math.abs(preview.duration-4)<.15);assert.ok(Math.abs(preview.time-1.5)<.15&&!preview.seeking);}
    await page.locator("#plan-add").click();await page.locator("#plan-add").click();
    const overlap=page.getByLabel("Track 2 Incoming overlap (s)",{exact:true});await overlap.fill("1");await overlap.press("Tab");
    await page.locator("#audition-a").setInputFiles(file);await page.locator("#audition-b").setInputFiles(file);
    await page.locator("#audition-render").click();
    await page.waitForFunction(()=>!document.querySelector("#audition-results").hidden||document.querySelector("#audition-status").textContent.startsWith("Audition not rendered"),{},{timeout:30000});
    const status=await page.locator("#audition-status").innerText();item.relinkEvidence=status;
    if(probe[44100].error){assert.match(status,/^Audition not rendered/);item.relink="unsupported-reported";}
    else{assert.match(status,/Both source SHA-256 hashes match/);assert.ok(await page.locator("#audition-results").isVisible());item.relink="rendered";}
    if(id==="wav16"){
     // Deterministically hold the next file read, without replacing native decoding.
     const hold=()=>page.evaluate(()=>{
      const original=File.prototype.arrayBuffer;
      window.__heldAudioRead=false;
      File.prototype.arrayBuffer=function(){
       const file=this;File.prototype.arrayBuffer=original;
       return new Promise((resolve,reject)=>{
        window.__heldAudioRead=true;
        window.__releaseAudioRead=()=>original.call(file).then(resolve,reject);
       });
      };
     });
     const held=()=>page.waitForFunction(()=>window.__heldAudioRead===true);
     const release=()=>page.evaluate(()=>{window.__releaseAudioRead();});
     const blocked=/Another local audio job is still running/;
     await hold();await page.locator("#file").setInputFiles(file);await held();
     await page.locator("#audition-render").click();
     assert.match(await page.locator("#audition-status").innerText(),blocked);
     await page.locator("#cancel").click();
     await page.locator("#audition-render").click();
     assert.match(await page.locator("#audition-status").innerText(),blocked);
     await release();await page.waitForFunction(()=>!document.querySelector("#file").disabled);
     await page.locator("#audition-render").click();
     await page.waitForFunction(()=>!document.querySelector("#audition-results").hidden&&document.querySelector("#audition-status").textContent.startsWith("Rendered"));
     await hold();await page.locator("#audition-render").click();await held();
     await page.locator("#file").setInputFiles(file);
     await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Another local audio job"));
     assert.match(await page.locator("#status").innerText(),blocked);
     await page.locator("#audition-clear").click();
     await page.locator("#retry-analysis").click();
     assert.match(await page.locator("#status").innerText(),blocked);
     await page.locator("#audition-a").setInputFiles(file);await page.locator("#audition-b").setInputFiles(file);
     assert.ok(await page.locator("#audition-render").isDisabled());
     await release();await page.waitForFunction(()=>!document.querySelector("#audition-render").disabled);
     await page.locator("#retry-analysis").click();
     await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Analysis complete"));
     item.sharedJobLease="both directions, cancellation retention, retry recovery";
    }
   }
   assert.deepEqual(errors,[]);
  }catch(e){item.failure=String(e);process.exitCode=1;}
  finally{await page.close();}
 }
 // Force only the original File object URL to fail; the app must recover
 // with its actual locally generated WAV and still seek the native player.
 const fallback=await context.newPage();await fallback.goto(origin+prefix);
 await fallback.evaluate(()=>{
  const create=URL.createObjectURL.bind(URL);
  URL.createObjectURL=value=>create(value instanceof File?new Blob(["invalid media"],{type:"audio/wav"}):value);
 });
 const fixture=await readFile(path.join(fixtures,"wav16.wav"));
 await fallback.locator("#file").setInputFiles({name:"wav16.wav",mimeType:"audio/wav",buffer:fixture});
 await fallback.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Analysis complete")&&document.querySelector("#preview-status").textContent.startsWith("Compatibility preview")&&document.querySelector("#preview").readyState>=1,{},{timeout:30000});
 await fallback.locator("#preview").evaluate(el=>{el.currentTime=1.5;});
 await fallback.waitForFunction(()=>{const el=document.querySelector("#preview");return !el.seeking&&Math.abs(el.currentTime-1.5)<.15;});
 report.forcedCompatibilityPreview=await fallback.locator("#preview-status").innerText();
 await fallback.locator("#cancel").click();
 assert.equal(await fallback.locator("#preview").getAttribute("src"),null);
 assert.equal(await fallback.locator("#preview-status").innerText(),"");
 await fallback.close();
 const bad=await context.newPage();await bad.goto(origin+prefix);
 await bad.locator("#file").setInputFiles({name:"bad.mp3",mimeType:"audio/mpeg",buffer:Buffer.from("not an audio file")});
 await bad.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Unable to analyse file"),{},{timeout:30000});
 report.corruptInput=await bad.locator("#status").innerText();
 assert.match(report.corruptInput,/Header hint: Unidentified format/);
 assert.match(report.corruptInput,/trusted offline audio editor/);
 await bad.close();
 const oversized=await context.newPage();await oversized.goto(origin+prefix);
 // Header-only FLAC deliberately declares 721 seconds: reject before native decode.
 const over=Buffer.alloc(42);over.write("fLaC");over[4]=128;over.writeUInt16BE(34,6);over.writeUInt16BE(48000>>4,18);over[20]=3;over[21]=0x70;over.writeUInt32BE(48000*721,22);
 await oversized.locator("#file").setInputFiles({name:"oversized.flac",mimeType:"audio/flac",buffer:over});
 await oversized.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Unable to analyse file"),{},{timeout:30000});
 report.predecodeBudget=await oversized.locator("#status").innerText();
 assert.match(report.predecodeBudget,/Declared FLAC audio exceeds the pre-decode/);
 assert.doesNotMatch(report.predecodeBudget,/offline audio editor/);
 await oversized.close();
 // Header-only synthetic Ogg declarations exercise the guard, not codec support.
 report.oggChannelBudget={};
 for(const codec of ["Vorbis","Opus"]){
  const p=28,len=30,b=Buffer.alloc(p+len);
  b.write("OggS");b[5]=2;b[26]=1;b[27]=len;
  if(codec==="Vorbis"){b[p]=1;b.write("vorbis",p+1);b[p+11]=9;b.writeUInt32LE(48000,p+12);b[p+28]=0xb8;b[p+29]=1;}
  else{b.write("OpusHead",p);b[p+8]=1;b[p+9]=9;b[p+18]=255;b[p+19]=9;for(let i=0;i<9;i++)b[p+21+i]=i;}
  const page=await context.newPage();await page.goto(origin+prefix);
  await page.locator("#file").setInputFiles({name:"oversized.ogg",mimeType:"audio/ogg",buffer:b});
  await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Unable to analyse file"),{},{timeout:30000});
  const message=await page.locator("#status").innerText();
  assert.match(message,/Declared Ogg audio exceeds the pre-decode channel budget/);
  assert.doesNotMatch(message,/offline audio editor/);
  report.oggChannelBudget[codec]=message;
  await page.close();
 }
 assert.deepEqual(external,[]);
 report.externalRequests=external.length;
 report.nativeFixtureGate=results.length===variants.length&&results.every(r=>r.app==="analyzed"&&r.preview==="seeked"&&r.relink==="rendered"&&!r.failure);
 console.log(JSON.stringify(report,null,2));
 assert.equal(report.nativeFixtureGate,true,"Mandatory native codec matrix did not qualify; inspect the JSON report");
}finally{
 await writeFile(output,JSON.stringify(report,null,2)+"\n");
 await browser?.close();server.close();await rm(fixtures,{recursive:true,force:true});
}
