export function evaluateAnnotatorAgreement(manifest) {
  const labels=["intro","ambient-intro","build","breakdown","drop","groove","cooldown","bridge","outro","ambient-outro","unknown","ambiguous"];
  const known=x=>x!=="unknown"&&x!=="ambiguous";
  const id=x=>typeof x==="string"&&x.length<=512&&x.trim()===x&&x.length>0;
  const ratio=(a,b)=>b>0?a/b:null;
  if(!manifest||manifest.schemaVersion!==1||!Array.isArray(manifest.tracks)||!manifest.tracks.length||manifest.tracks.length>300)throw Error("Invalid agreement manifest");
  let testTracks=0,eligibleTracks=0,pairs=0,totalPairSeconds=0,knownPairSeconds=0,agreeSeconds=0,kappaSum=0,kappaPairs=0,work=0;
  const seen=new Set();
  for(const t of manifest.tracks){
    if(!t||typeof t.sha256!=="string"||!/^[a-f0-9]{64}$/.test(t.sha256)||seen.has(t.sha256)||!["train","dev","test"].includes(t.split)||!Number.isFinite(t.durationSec)||t.durationSec<=0||t.durationSec>86400)throw Error("Invalid agreement track");
    seen.add(t.sha256);
    if(t.split==="test")testTracks++;
    const ratings=t.independentStructureRatings;
    if(ratings===undefined)continue;
    if(!Array.isArray(ratings)||ratings.length<1||ratings.length>8)throw Error("Invalid independent rating count");
    const ids=new Set();
    for(const r of ratings){
      if(!r||!id(r.annotator)||ids.has(r.annotator)||!id(r.revision)||!Array.isArray(r.segments)||!r.segments.length||r.segments.length>1024)throw Error("Invalid independent rating");
      ids.add(r.annotator);
      let end=0;
      for(const s of r.segments){
        if(!s||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start!==end||s.end<=s.start||s.end>t.durationSec||!labels.includes(s.label))throw Error("Invalid independent rating partition");
        end=s.end;
      }
      if(end!==t.durationSec)throw Error("Independent rating must cover source");
    }
    if(t.split!=="test"||ratings.length<2)continue;
    eligibleTracks++;
    for(let a=0;a<ratings.length;a++)for(let b=a+1;b<ratings.length;b++){
      const p=ratings[a].segments,q=ratings[b].segments;
      work+=p.length+q.length;
      if(work>2000000)throw Error("Agreement comparison exceeds work budget");
      let i=0,j=0,common=0,same=0;
      const left=new Map(),right=new Map();
      while(i<p.length&&j<q.length){
        const x=p[i],y=q[j],dt=Math.min(x.end,y.end)-Math.max(x.start,y.start);
        if(dt>0&&known(x.label)&&known(y.label)){
          common+=dt;if(x.label===y.label)same+=dt;
          left.set(x.label,(left.get(x.label)??0)+dt);right.set(y.label,(right.get(y.label)??0)+dt);
        }
        if(x.end<=y.end)i++;
        if(y.end<=x.end)j++;
      }
      pairs++;totalPairSeconds+=t.durationSec;knownPairSeconds+=common;agreeSeconds+=same;
      if(common>0){
        const expected=labels.reduce((s,l)=>s+((left.get(l)??0)/common)*((right.get(l)??0)/common),0);
        if(1-expected>1e-12){kappaSum+=(same/common-expected)/(1-expected);kappaPairs++;}
      }
    }
  }
  return {schemaVersion:1,testTracks,eligibleTracks,missingPairTracks:testTracks-eligibleTracks,pairs,totalPairSeconds,knownPairSeconds,unknownPairSeconds:Math.max(0,totalPairSeconds-knownPairSeconds),agreeSeconds,coverage:ratio(knownPairSeconds,totalPairSeconds),observedAgreement:ratio(agreeSeconds,knownPairSeconds),meanPairKappa:ratio(kappaSum,kappaPairs),definedKappaPairs:kappaPairs,undefinedKappaPairs:pairs-kappaPairs,limitations:["Only test rows; unordered annotator pairs within recordings. Unknown/ambiguous time in either rating is excluded and reported. Agreement is duration-weighted across pairs; kappa is an unweighted mean over defined pair-specific kappas. Multiple pairs from a track are dependent; no confidence interval or independence claim. Input declarations do not authenticate annotators or demonstrate model accuracy."]};
}
