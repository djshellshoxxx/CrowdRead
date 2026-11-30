import {closeSync, constants, fstatSync, openSync, readSync, statSync} from "node:fs";
import {createHash} from "node:crypto";
import {evaluateDrops} from "./drop-evaluation.mjs";
import {pilotPreflight} from "./pilot-preflight.mjs";
import {evaluateStructure} from "./structure-evaluation.mjs";

const MAX_FILE = 64 * 1024 * 1024;
const MAX_TOTAL = 256 * 1024 * 1024;
const MAX_EXPORTS = 10000;
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

function readBoundedJson(path, limit) {
  // Local paths only; never publish a pathname in the receipt.
  if (!statSync(path).isFile()) throw new Error("Evaluation input is nonregular");
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > limit || info.size < 1)
      throw new Error("Evaluation input is empty, nonregular, or exceeds byte budget");
    const bytes = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < bytes.length) {
      const n = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (!n) throw new Error("Evaluation input changed during read");
      offset += n;
    }
    if (readSync(fd, Buffer.alloc(1), 0, 1, null))
      throw new Error("Evaluation input changed during read");
    const value = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
    return {value, sha256: sha256(bytes), byteLength: bytes.length};
  } finally {
    closeSync(fd);
  }
}

const args = process.argv.slice(2);
const preflight = args[0] === "--pilot-preflight";
if (preflight) args.shift();
let expected = null;
if (args[0] === "--manifest-sha256") {
  args.shift();
  expected = args.shift();
  if (typeof expected !== "string" || !/^[a-f0-9]{64}$/.test(expected))
    throw new Error("Expected a lowercase SHA-256 manifest digest");
}
const [manifestPath, ...paths] = args;
if (!manifestPath || args.some(x => x.startsWith("--")) || paths.length > MAX_EXPORTS)
  throw new Error("Usage: node tools/evaluate-drops.mjs [--manifest-sha256 HEX] manifest.json [export1.json ...]");
const manifest = readBoundedJson(manifestPath, MAX_FILE);
if (expected !== null && expected !== manifest.sha256)
  throw new Error("Frozen manifest SHA-256 mismatch");
if (preflight) {
  if (paths.length) throw new Error("Pilot preflight accepts only a manifest, never predictions");
  const report = pilotPreflight(manifest.value);
  // Validate optional full structure annotations before opening predictions.
  evaluateStructure(manifest.value, []);
  console.log(JSON.stringify({...report, manifestSha256:manifest.sha256, manifestByteLength:manifest.byteLength},null,2));
  if (!report.declaredReady) process.exitCode = 2;
} else {
if (manifest.value?.corpusKind === "real-audio" && expected === null)
  throw new Error("Real-audio evaluation requires a preregistered --manifest-sha256");
let remaining = MAX_TOTAL - manifest.byteLength;
const evidence = [], receipts = [];
for (const path of paths) {
  const file = readBoundedJson(path, Math.min(MAX_FILE, remaining));
  remaining -= file.byteLength;
  const v = file.value;
  // Keep only fields used for scoring, not potentially large feature arrays.
  evidence.push({schemaVersion:v?.schemaVersion, buildRevision:v?.buildRevision, source:v?.source,
    defaultBaseline:{kind:v?.defaultBaseline?.kind,drops:v?.defaultBaseline?.drops,segments:v?.defaultBaseline?.segments}});
  receipts.push({sourceSha256:v?.source?.sha256, exportSha256:file.sha256, byteLength:file.byteLength});
}
const report = evaluateDrops(manifest.value, evidence);
const structure = evaluateStructure(manifest.value, evidence);
if (structure !== null) report.structure = structure;
receipts.sort((a,b) => a.sourceSha256.localeCompare(b.sourceSha256));
report.inputReceipt = {
  schemaVersion: 1,
  manifestSha256: manifest.sha256,
  manifestByteLength: manifest.byteLength,
  expectedManifestSha256: expected,
  matchedExpectedManifest: expected === null ? null : true,
  evidence: receipts,
  limitation: "Exact input-byte fingerprints; not a timestamp, signature, or proof of model build, rights, or annotator independence."
};
console.log(JSON.stringify(report,null,2));

}
