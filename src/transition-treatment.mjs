import {neutral,validateTreatment} from "./audition.mjs";
// Persist explicit treatments by ordered occurrence pair, never by file name or index.
export function cleanTreatment(t){
 validateTreatment(t);
 return {curve:t.curve,decks:t.decks.map(d=>({gain:d.gain,low:d.low,mid:d.mid,high:d.high}))};
}
export function defaultTreatment(){return {curve:"linear",decks:[neutral(),neutral()]};}
function allowedPairs(plan){return new Set(plan.spans.slice(1).flatMap((b,i)=>b.overlap>0?[plan.spans[i].id+":"+b.id]:[]));}
export function normalizeTreatments(plan,entries,{prune=false}={}){
 if(!Array.isArray(entries)||entries.length>49)throw new RangeError("Invalid transition treatments");
 const allowed=allowedPairs(plan),seen=new Set(),out=[];
 for(const entry of entries){
  if(!entry||typeof entry.a!=="string"||typeof entry.b!=="string"||!/^occ-[1-9][0-9]{0,8}$/.test(entry.a)||!/^occ-[1-9][0-9]{0,8}$/.test(entry.b))throw new RangeError("Invalid treatment pair");
  const key=entry.a+":"+entry.b;
  if(seen.has(key))throw new RangeError("Duplicate treatment pair");
  seen.add(key);
  const treatment=cleanTreatment(entry.treatment);
  if(!allowed.has(key)){if(prune)continue;throw new RangeError("Treatment must reference an adjacent positive overlap");}
  out.push({a:entry.a,b:entry.b,treatment});
 }
 // Stable ordering follows set order, independent of edit order.
 const order=new Map([...allowed].map((k,i)=>[k,i]));
 return out.sort((x,y)=>order.get(x.a+":"+x.b)-order.get(y.a+":"+y.b));
}
export function treatmentFor(entries,a,b){const entry=entries.find(t=>t.a===a&&t.b===b);return entry?cleanTreatment(entry.treatment):defaultTreatment();}
export function replaceTreatment(plan,entries,a,b,treatment){
 return normalizeTreatments(plan,[...entries.filter(t=>t.a!==a||t.b!==b),{a,b,treatment}]);
}
