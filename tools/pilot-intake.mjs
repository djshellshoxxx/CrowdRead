import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fingerprint,readJson} from './pilot-source-files.mjs';
import {pilotPreflight} from './pilot-preflight.mjs';

// Operator-supplied rights, grouping, duration, rate and genre are declarations, not inferred facts.
export async function buildDraft(input, inspect) {
  const str=x=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=512&&!x.includes("\0");
  const styles=["liquid","neurofunk","jump-up","jungle","other-dnb"];
  const keys=["sourcePath","sourceReference","recordingFamily","artistGroups","rights","split","durationSec","analysisSampleRateHz","subgenre"];
  if(input?.schemaVersion!==1||!str(input.referenceRevision)||typeof input.modelCommit!=="string"||!/^[a-f0-9]{40}$/.test(input.modelCommit)||!Array.isArray(input.tracks)||!input.tracks.length||input.tracks.length>300)throw Error("Invalid intake");
  const manifest={schemaVersion:1,referenceRevision:input.referenceRevision,modelCommit:input.modelCommit,corpusKind:"real-audio",tracks:[]};
  const sourcePaths={},sourceReferences={},seen=new Set(),families=new Map(),artists=new Map();
  for(const t of input.tracks){
    if(!t||typeof t!=="object"||Object.keys(t).some(k=>!keys.includes(k))||typeof t.sourcePath!=="string"||!t.sourcePath.trim()||t.sourcePath.length>4096||t.sourcePath.includes("\0")||!str(t.sourceReference)||!str(t.recordingFamily)||!str(t.rights)||!Array.isArray(t.artistGroups)||!t.artistGroups.length||t.artistGroups.length>64||!t.artistGroups.every(str)||new Set(t.artistGroups).size!==t.artistGroups.length||!["train","dev","test"].includes(t.split)||!Number.isFinite(t.durationSec)||t.durationSec<=0||!Number.isSafeInteger(t.analysisSampleRateHz)||t.analysisSampleRateHz<=0||!styles.includes(t.subgenre))throw Error("Invalid intake row");
    for(const [map,ks] of [[families,[t.recordingFamily]],[artists,t.artistGroups]])for(const k of ks){
      if(map.has(k)&&map.get(k)!==t.split)throw Error("Group split leakage");
      map.set(k,t.split);
    }
  }
  for(const t of input.tracks){
    const {sha256,path}=await inspect(t.sourcePath);
    if(typeof sha256!=="string"||!/^[a-f0-9]{64}$/.test(sha256)||seen.has(sha256)||typeof path!=="string"||!path)throw Error("Invalid or duplicate source bytes");
    seen.add(sha256);
    manifest.tracks.push({sha256,recordingFamily:t.recordingFamily,artistGroups:[...t.artistGroups],genre:"DnB",rights:t.rights,annotationRevision:"pending-independent-annotation",split:t.split,durationSec:t.durationSec,analysisSampleRateHz:t.analysisSampleRateHz,labelStatus:"unknown",drops:[],annotators:[],pilot:{subgenre:t.subgenre,challenges:[],completeStructureRevision:null}});
    sourcePaths[sha256]=path;sourceReferences[sha256]=t.sourceReference;
  }
  return {schemaVersion:1,kind:"unlabeled-private-pilot-draft",manifest,sourcePaths,sourceReferences,empiricalQualification:false};
}

export async function intakeFromFile(file){
  const {value}=await readJson(file,2*1024**2);
  const draft=await buildDraft(value,async sourcePath=>{
    const path=resolve(dirname(resolve(file)),sourcePath);
    const {sha256}=await fingerprint(path,2*1024**3);
    return {sha256,path};
  });
  // The canonical evaluator validates the generated manifest; an unlabeled cohort must never qualify.
  const preflight=pilotPreflight(draft.manifest);
  if(preflight.declaredReady)throw Error('Unexpected ready draft');
  return {...draft,preflight};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    if(process.argv.length!==3)throw Error('Usage');
    console.log(JSON.stringify(await intakeFromFile(process.argv[2]),null,2));
  }catch{
    console.error('Pilot intake failed; check local files, metadata, grouping and duplicate bytes.');
    process.exitCode=1;
  }
}
