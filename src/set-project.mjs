import {normalizeTreatments} from "./transition-treatment.mjs";
import {validSourceHash} from "./source-identity.mjs";
import {buildSetPlan} from "./set-plan.mjs";
import {validateBandProfile} from "./band-profile.mjs";

export const PROJECT_MAX_BYTES=16*1024*1024;
const KIND="crowdread-set-project";
const SOURCE="source-overview-v1";
function fail(message){throw new RangeError(message);}
function identifier(value,prefix){
 if(typeof value!=="string"||!new RegExp("^"+prefix+"-[1-9][0-9]{0,8}$").test(value))fail("Invalid project identifier");
 return value;
}
function cleanAsset(a,version){
 if(!a||typeof a.name!=="string"||!a.name.length||a.name.length>1024||!a.overview||!Array.isArray(a.overview.frames)||a.overview.frames.length>1201)fail("Invalid project asset");
 const id=identifier(a.id,"asset");
 const bandProfile=version>=2&&a.overview.bandProfile!==undefined?validateBandProfile(a.overview.bandProfile,a.overview.duration):null;
 if(version>=3&&a.sourceHash!==undefined&&!validSourceHash(a.sourceHash))fail("Invalid source SHA-256");
 return {id,name:a.name,...(version>=3&&a.sourceHash!==undefined?{sourceHash:a.sourceHash}:{}),overview:{duration:a.overview.duration,...(bandProfile?{bandProfile:{version:bandProfile.version,upperHz:bandProfile.upperHz,frames:bandProfile.frames.map(f=>({start:f.start,end:f.end,powers:f.powers?.slice()??null}))}}:{}),frames:a.overview.frames.map(f=>{
  if(!f||typeof f!=="object")fail("Invalid source frame");
  return {start:f.start,end:f.end,rmsDbfs:f.rmsDbfs,peak:f.peak,centroidHz:f.centroidHz,bands:Array.isArray(f.bands)?f.bands.slice():f.bands};
 })}};
}
function cleanItem(i){
 if(!i||typeof i!=="object")fail("Invalid project occurrence");
 return {id:identifier(i.id,"occ"),assetId:identifier(i.assetId,"asset"),cueIn:i.cueIn,cueOut:i.cueOut,rate:i.rate,overlap:i.overlap,locked:i.locked};
}
function normalize(raw){
 if(!raw||raw.kind!==KIND||!([1,2,3,4].includes(raw.schemaVersion))||raw.featureVersion!==(raw.schemaVersion===4?"source-overview-treatment-v4":raw.schemaVersion===3?"source-overview-identity-v3":raw.schemaVersion===2?"source-overview-band-power-v2":SOURCE))fail("Unsupported project format or feature version");
 if(!Array.isArray(raw.assets)||raw.assets.length>50||!Array.isArray(raw.occurrences)||raw.occurrences.length>50)fail("Invalid project size");
 const assets=new Map();
 for(const a of raw.assets){const clean=cleanAsset(a,raw.schemaVersion);if(assets.has(clean.id))fail("Duplicate project asset");assets.set(clean.id,clean);}
 const items=raw.occurrences.map(cleanItem);
 if(new Set(items.map(i=>i.assetId)).size!==assets.size)fail("Project contains missing or unused assets");
 const plan=buildSetPlan(assets,items);
 const serial=Math.max(0,...[...assets.keys(),...items.map(i=>i.id)].map(id=>Number(id.split("-")[1])));
 const treatments=normalizeTreatments(plan,raw.schemaVersion===4?raw.treatments:[]);
 return {assets,items,plan,serial,treatments};
}
export function encodeSetProject(assets,items,treatments=[]){
 const used=[...new Set(items.map(i=>i.assetId))];
 const sourceAssets=used.map(id=>assets.get(id));
 const schemaVersion=treatments.length?4:sourceAssets.some(a=>a?.sourceHash!==undefined)?3:sourceAssets.some(a=>a?.overview?.bandProfile!==undefined)?2:1;
 const featureVersion=schemaVersion===4?"source-overview-treatment-v4":schemaVersion===3?"source-overview-identity-v3":schemaVersion===2?"source-overview-band-power-v2":SOURCE;
 const normalized=normalize({kind:KIND,schemaVersion,featureVersion,assets:sourceAssets,occurrences:items,treatments});
 const text=JSON.stringify({kind:KIND,schemaVersion,featureVersion,assets:[...normalized.assets.values()],occurrences:normalized.items,...(schemaVersion===4?{treatments:normalized.treatments}:{})});
 if(new TextEncoder().encode(text).length>PROJECT_MAX_BYTES)fail("Project exceeds 16 MiB");
 return text;
}
export function decodeSetProject(text){
 if(typeof text!=="string"||text.length>PROJECT_MAX_BYTES||new TextEncoder().encode(text).length>PROJECT_MAX_BYTES)fail("Project exceeds 16 MiB");
 let raw;try{raw=JSON.parse(text);}catch{fail("Project is not valid JSON");}
 const result=normalize(raw);
 // Measurements in an imported document are not independently verified.
 for(const asset of result.assets.values())asset.imported=true;
 return result;
}

// IDs are bounded even when a saved document supplies the highest permitted serial.
export function allocateSetId(prefix,serial,used){
 if(!["asset","occ"].includes(prefix)||!Number.isSafeInteger(serial)||serial<0||serial>999999999||!(used instanceof Set)||used.size>102)fail("Invalid identifier allocation state");
 for(let n=0;n<=used.size;n++){serial=serial===999999999?1:serial+1;const id=prefix+"-"+serial;if(!used.has(id))return {id,serial};}
 fail("No project identifier available");
}
