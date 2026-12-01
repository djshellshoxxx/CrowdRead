# Stage B recording acquisition and unlabeled intake
Date: 2026-11-30. Base: ea545d6bdb4b95f2d2c86d071380fe74a8467c99. Lane owns only tools/pilot-intake.mjs, the two helper exports in tools/pilot-source-files.mjs, test/pilot-intake.test.mjs and this record. Main rechecked, zero open PRs, prior main checks successful (46533559517); Pages request failed, local Git DNS failed. No audio or independent annotations acquired in this environment.

## Candidate screening queue — not a corpus or permission determination
Indexed original track pages showed the following license statements on retrieval; re-open the official page before downloading, save the applicable exact license/deed and terms privately, and confirm that the file is the entire intended track, not an edit, loop or preview. Artist tags are recruitment hints only. Do not view model predictions or comments about drop timing while labeling. Do not count one artist as several independent test clusters.

| Candidate | Source-stated license | Provisional style |
|---|---|---|
| [Amarent — Some Bass & Drums](https://freemusicarchive.org/music/amarent/free-electronic-music/some-bass-drums/) | CC BY 4.0 | other DnB / cross-genre |
| [1000 Handz — Garage Baker](https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-drum-bass-instrumentals/garage-baker/) | CC BY 4.0 | other DnB |
| [1000 Handz — Special Forces](https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-drum-bass-instrumentals/special-forces/) | CC BY 4.0 | same artist group |
| [1000 Handz — Long Distance](https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-drum-bass-instrumentals/long-distance-1/) | CC BY 4.0 | same artist group |
| [Rolemusic — pl4y1ng](https://freemusicarchive.org/music/Rolemusic/~/mixdown) | CC BY 3.0 | chiptune/jungle |
| [Hikuneon — Mental Breakout](https://www.newgrounds.com/audio/listen/1146926) | attribution + share alike | neurofunk |
| [Artackni — Dark matter](https://www.newgrounds.com/audio/listen/1158639) | attribution + share alike | neurofunk |
| [Artackni & paranoidkid2580 — LIGHT](https://www.newgrounds.com/audio/listen/1395164) | attribution + share alike | neurofunk / artcore; both collaborators grouped |
| [HypercubeRecords — Liquid](https://www.newgrounds.com/audio/listen/1036093) | attribution + share alike | liquid / neuro tags |
| [DjDieswyx — Judged](https://www.newgrounds.com/audio/listen/1544823) | attribution + share alike | jungle |
| [XerXer716 — Joy Of Discovery](https://www.newgrounds.com/audio/listen/1555681) | attribution | jungle |
| [FOURTENTH — jumpup dnb (beat battle 2024)](https://www.newgrounds.com/audio/listen/1533527) | attribution | jump-up; 26-second excerpt-like item, reserve only |

Restricted/conditional leads, not cleared for the default cohort: [Tryzon — Sound Barriers](https://www.newgrounds.com/audio/listen/1328072) (BY-ND), [BoDleasons — Sunny Horizons](https://freemusicarchive.org/music/bodleasons/drum-bass/sunny-horizons/) (BY-NC-ND 4.0), [Iliaque — Oblation](https://freemusicarchive.org/music/Iliaque/single/oblation/) (BY-NC-SA 4.0), [BrandonTurner — Secret Gardens](https://www.newgrounds.com/audio/listen/1606133) (BY-NC-SA), [lowsignal — Servo](https://www.newgrounds.com/audio/listen/1613621) (BY-NC-ND). Confirm rights for intended evaluation and any sharing before including. Exclude the Alex Morgan AI-generated jungle track and mix from the primary human-produced single-track cohort; keep the short FOURTENTH item out unless separately qualified as a complete recording. Do not assume Raveform's annotation license grants any rights to its linked music. The FMA research dataset's small/medium/large archives are 30-second excerpts; its full archive is 879 GiB ([dataset](https://github.com/mdeff/fma)), so use individual authorized full-track downloads, not a bulk archive. This queue is 12 leads (including one short reserve), not 12 acquired or approved tracks. Jump-up and independent artist coverage remain insufficient.

## Offline intake
Use Node 22.12+ and an operator-authored JSON outside Git. All input metadata is declared; do not derive labels from the detector. Example shape (synthetic placeholders, not evidence):
```json
{"schemaVersion":1,"referenceRevision":"private-pilot-draft-v1","modelCommit":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","tracks":[{"sourcePath":"audio/example.wav","sourceReference":"private rights evidence record 1","recordingFamily":"family-1","artistGroups":["artist-1"],"rights":"verified private license record 1","split":"test","durationSec":120,"analysisSampleRateHz":22050,"subgenre":"liquid"}]}
```
Replace every value. Record decoded source duration independently and use the pinned application's actual analysis rate (example is not a required rate). Use all collaborators, remixes and aliases in connected groups; assign splits before viewing test predictions. Run:
```sh
node tools/pilot-intake.mjs private/intake.json > private/draft-bundle.json
```
The tool validates metadata, refuses group split leakage, hashes exact local bytes using the existing bounded verifier, refuses byte duplicates and missing files, and emits an unknown-only manifest plus separate private path and source-reference mappings. Its preflight is necessarily incomplete. No labels, challenge flags, structures, rights verification, decodability, source duration or empirical results are inferred. The draft bundle contains absolute paths; never publish it. Split the bundle's manifest and sourcePaths objects into private/manifest.json and private/source-paths.json for existing tooling. Keep sourceReferences and rights records separately. Do not freeze the unlabeled draft as the final reference.

## Handoff and acceptance
Acquire through publisher-provided downloads on an authorized local computer; do not scrape or circumvent access. Add at least 30 full tracks, all five styles, at least 10 known independent test clusters, independently reviewed no-drop and fake-drop/halftime/tempo-change coverage, and ten complete structures. Two independent human annotators work without detector predictions; preserve originals, then adjudicate. Run source verifier and pilot preflight, freeze final manifest digest independently, then export default candidates from exact pinned app and score. Until actual receipts and labels exist, empirical gates remain open. Physical-device testing and live Pages verification also outstanding; no DAW Web changes. Direct pure draft checks passed (11 assertions with injected fingerprints, not audio); committed Node integration regressions require exact-head CI. No independent worker invoked.
