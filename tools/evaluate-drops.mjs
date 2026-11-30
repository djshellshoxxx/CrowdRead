import {readFileSync} from "node:fs";
import {evaluateDrops} from "./drop-evaluation.mjs";
const [manifestPath,...paths]=process.argv.slice(2);
if(!manifestPath)throw Error("Usage: node tools/evaluate-drops.mjs manifest.json [export1.json ...]");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const manifest=read(manifestPath), evidence=paths.map(read);
console.log(JSON.stringify(evaluateDrops(manifest,evidence),null,2));
