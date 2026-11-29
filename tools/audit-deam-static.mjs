// Offline DEAM static annotation audit; supply two lawfully obtained CSVs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export function parseDEAM(csv) {
 const [header,...lines]=csv.trim().split(/\r?\n/),cols=header.split(",").map(x=>x.trim()),keys=["song_id","valence_mean","valence_std","arousal_mean","arousal_std"];
 const optional=["valence_ max_mean","valence_min_mean","arousal_max_mean","arousal_min_mean"];
 const ix=keys.map(k=>cols.indexOf(k));if(ix.includes(-1)||new Set(cols).size!==cols.length)throw Error("Missing or duplicate required column");
 return lines.filter(x=>x.trim()).map(line=>{const cells=line.split(",");if(cells.length!==cols.length)throw Error("Malformed row");const v=ix.map(i=>cells[i].trim()===""?NaN:Number(cells[i]));if(v.some(x=>!Number.isFinite(x))||!Number.isInteger(v[0])||[v[1],v[3]].some(x=>x<1||x>9)||[v[2],v[4]].some(x=>x<0||x>8))throw Error("Invalid rating");const row=Object.fromEntries(keys.map((k,i)=>[k,v[i]]));for(const k of optional){const i=cols.indexOf(k);if(i>=0){const val=cells[i].trim()===""?NaN:Number(cells[i]);if(!Number.isFinite(val)||val<1||val>9)throw Error("Invalid extrema");row[k]=val;}}return row;});
}
export function summarizeDEAM(first,second){
 const a=parseDEAM(first),b=parseDEAM(second),all=[...a,...b];
 if(!a.length||!b.length)throw Error("Both cohorts must contain song annotations");
 if(new Set(all.map(x=>x.song_id)).size!==all.length)throw Error("Duplicate song ID");
 const mean=x=>x.reduce((s,v)=>s+v,0)/x.length;
 const quantile=(arr,q)=>{const x=[...arr].sort((a,b)=>a-b),p=(x.length-1)*q,i=Math.floor(p);return x[i]+(x[Math.min(i+1,x.length-1)]-x[i])*(p-i)};
 function stats(rows,k){const means=rows.map(x=>x[k+"_mean"]),sd=rows.map(x=>x[k+"_std"]),m=mean(means);return {meanRating:m,betweenSongSD:Math.sqrt(mean(means.map(x=>(x-m)**2))),meanAnnotatorSD:mean(sd),medianAnnotatorSD:quantile(sd,.5),annotatorSDAtLeast1:sd.filter(x=>x>=1).length,annotatorSDAtLeast2:sd.filter(x=>x>=2).length,ratingRange:[Math.min(...means),Math.max(...means)]};}
 function cohort(rows){const av=rows.map(x=>x.arousal_mean),vv=rows.map(x=>x.valence_mean),ma=mean(av),mv=mean(vv),cross=mean(av.map((x,i)=>(x-ma)*(vv[i]-mv))),va=mean(av.map(x=>(x-ma)**2)),vvv=mean(vv.map(x=>(x-mv)**2));return {songs:rows.length,arousal:stats(rows,"arousal"),valence:stats(rows,"valence"),meanRatingPearson:va&&vvv?cross/Math.sqrt(va*vvv):null};}
 const ma=mean(a.map(x=>x.arousal_mean)),mv=mean(a.map(x=>x.valence_mean)),variance=a.reduce((s,x)=>s+(x.arousal_mean-ma)**2,0),slope=variance>0?a.reduce((s,x)=>s+(x.arousal_mean-ma)*(x.valence_mean-mv),0)/variance:null;
 const errors=b.map(x=>({base:x.valence_mean-mv,oracle:slope===null?null:x.valence_mean-Math.min(9,Math.max(1,mv+slope*(x.arousal_mean-ma)))}));
 const errorStats=k=>errors.some(x=>x[k]===null)?null:({mae:mean(errors.map(x=>Math.abs(x[k]))),rmse:Math.sqrt(mean(errors.map(x=>x[k]**2)))});
 const extrema={};for(const k of ["arousal","valence"]){const maxKey=k==="valence"?"valence_ max_mean":"arousal_max_mean";const spans=b.map(x=>x[maxKey]-x[k+"_min_mean"]);if(spans.some(x=>!Number.isFinite(x)||x<0))throw Error("Missing or inverted extrema");extrema[k]={n:spans.length,meanSpan:mean(spans),medianSpan:quantile(spans,.5),spanAtLeast3:spans.filter(x=>x>=3).length};}
 return {all:cohort(all),first:cohort(a),second:cohort(b),observedExtremaSecondCohort:extrema,oracleArousalToValence:{train:a.length,test:b.length,slope,constantMeanBaseline:errorStats("base"),linearFromHumanArousalRating:errorStats("oracle")}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){if(process.argv.length!==4)throw Error('Usage: node tools/audit-deam-static.mjs FIRST.csv SECOND.csv');console.log(JSON.stringify(summarizeDEAM(...process.argv.slice(2).map(p=>readFileSync(p,'utf8'))),null,2));}
