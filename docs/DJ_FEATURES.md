# CrowdRead — DJ workbench expansion specification v0.1

Status: proposed requirements, not implemented features. 2026-11-29.

## Implementation policy

The seven core components in [SPECIFICATION.md](SPECIFICATION.md) and the [Mix Intelligence specification](MIX_INTELLIGENCE.md) remain authoritative. Existing CR roadmap and Mix Intelligence identifiers retain precedence for scheduling; DJ identifiers are detailed acceptance groups, not duplicate implementation tasks. Reuse the normative overlap/EQ/listening-comfort requirements and mandatory WAV/Ogg/MP3/FLAC compatibility from MIX_INTELLIGENCE.md. Where this annex overlaps, implement and test the shared feature once. Complete and qualify the core release milestones before starting dependent feature packs. Shared prerequisites (beat grids, cue editing, source-time mapping, reusable audio features) belong in the core rather than in duplicated add-ons. Research, test design and interface design can happen in advance. All capabilities must work locally without requiring a cloud service or music uploads. No algorithm is allowed to invent missing metadata or claim that compatibility or audience response is certain.

Priority: P0 core/shared prerequisite; P1 first post-core release; P2 additional productivity and analysis; P3 experimental or dependency-heavy. All feature scores are evidence-labeled, versioned, explainable and editable. Unknown is not zero. Keep extensions separable and disabled until their individual acceptance gates pass.

## A. Musical structure, rhythm and harmony

### DJ-01 — Editable beatgrid and tempo maps (P0, CR-A prerequisite)
Detect candidate tempo, metrical level, beats and downbeats; show half/double tempo alternatives, beat phase, tempo changes and grid confidence. Provide tap tempo, nudge, first downbeat, insert/remove anchors, manual BPM, meter changes and reset/revert. Piecewise beat/time mapping enables drift correction on vinyl rips, live drums and jungle. Visualize beat, bar and phrase lines on waveform; click to audition.
Acceptance: strict tempo and beat continuity metrics; fixture grids at 87/174 BPM, offset starts, drift, silence, breaks and non-4/4; monotone source↔beat mapping, no invalid anchors, overrides survive reanalysis and exports, keyboard and touch editing. No forcing a tempo when ambiguity remains.

### DJ-02 — Phrase map and intelligent hot cues (P0 shared; enhanced auto-cues P1)
Input structure candidates and corrected grid. Infer possible phrase lengths using onset/band-change novelty and recurrence; do not assume every phrase is 8/16/32 bars. Distinguish segment, first beat, drop, intro, mix-in, mix-out, breakdown, bridge, last clean phrase and personal cue. Suggest cue in/out with reasons, alternatives and evidence. Allow custom colors, names, order, snap setting and free-position cue. Show bars/beats until cue; flag off-grid or ambiguous positions.
Acceptance: one-to-one matching at ±1s and phrase/bar tolerances with expert annotations; positive precision/recall and unknown coverage; cue time remains exact after grid corrections, unless user chooses resnap; repeated drops and asymmetric phrases supported.

### DJ-03 — Groove, swing and rhythmic fingerprints (P1)
Compute beat-synchronous onset accent vectors by band; compare kick/snare/hat or percussion probabilities, swing, off-beat density, syncopation proxies, beat salience, rhythmic regularity and variation. Distinguish automatic source guesses from manual annotations. Support normalized groove distances at half/double metrical levels and phase offsets; explore rolling vs broken, straight vs swung patterns. No universal preference ranking.
Acceptance: generated straight/swung, missing accent, rotated and syncopated patterns; robust similarity under gain change and known tempo scaling; validate against independent human rhythmic similarity/groove ratings; no meter-dependent metric if grid uncertain.

### DJ-04 — Harmonic navigator and tonal timeline (P1)
Show ranked pitch-class/key candidates, major/minor or unknown/other mode, Camelot/Open Key equivalents, local key changes, chroma and later chord estimates. Search same/relative/fifth relationships as optional heuristics; audition semitone changes and account for key lock vs pitch-varying playback. Compare overlapping sections' pitch-class distributions, tonal stability and bass notes rather than relying on a whole-track key alone. Surface atonality, ambiguity, detuning and intentional dissonance. User-defined harmonic rules supported.
Acceptance: all 24 major/minor mapping and enharmonic fixtures, semitone wrap, octave-independent pitch, key-lock vs unlocked rate math, local key-change fixtures; report exact and weighted key accuracy separately, calibrated uncertainty only if measured; blinded pair listening tests against same-key baseline, no guaranteed consonance.

### DJ-05 — Dynamic signature and sound palette (P1)
Visualize multiresolution waveform, spectral bands, spectral centroid, contrast, transients, bass weight, percussiveness, dynamic range and repeated-pattern map. Support track-vs-library percentile views and relative-to-track changes with explicit normalization, global and section-level features. Distinguish bright/dark, dense/sparse, bass-driven/melodic descriptors from inferred emotion. Compare sections side by side and use filters for library search.
Acceptance: gain invariance for declared normalized features, explicit units for absolute measurements, verified reference FFT/band-energy fixtures, no anti-phase mono cancellation masquerading as silence, finite outputs and silent-input abstention; accessible chart data.

### DJ-06 — Vocal, melodic and instrumental activity maps (P1 heuristic; P3 model)
Detect candidate voice, sustained melody, percussion and bass presence on a timeline. Manual voice/activity markers work before a model is available. Model output is multilabel with unknown, confidence and version; distinguish sung, spoken/MC, sample/chopped, instrumental and ambiguous where qualified. Use overlapping activity in transition laboratory; no lyric transcription needed.
Acceptance: held-out annotated examples by genre and voice type, per-class F1/precision/recall/coverage and overlap false alarms. Do not present spectral heuristics as verified vocal detection; if no qualified model, use manual annotations and mark unknown.

## B. Mixing and transition preparation

### DJ-07 — Transition laboratory (P1)
Two virtual decks for local preview, synchronized source/beat positions, cue choice, tempo/pitch-lock settings, per-deck gain, 3-band EQ, crossfader curves (linear/equal-power/user), transition length, start offset, cut and swap. Present synchronized waveforms, phrase markers, overlap context and separate measurement/risk panels. Preview uses deterministic offline render or controlled local playback. Export transition instructions, not modified music by default. Provide undo and audition comparison. No promise of CDJ/DVS parity.
Acceptance: exact source/played-time mapping, seek, rate, trim, mute and fade fixtures; equal-power curve defined without promising constant acoustic power for correlated signals; render peak/headroom, no hidden normalization or clipping, headphone-safe default digital attenuation, playback starts only on user action; identify when actual pitch-lock implementation unavailable.

### DJ-08 — Double-drop and layering finder (P1)
Find track pairs or bounded top-K combinations with compatible drop event timing, phrase length, beat phase, target tempo, selected section harmony, bass occupancy and optional voice overlap. Support aligned first/second drops, staggered drops, swap, false-drop recovery and intentional contrast. For each candidate give source cues, target BPM, offset, suggested transition type, evidence breakdown, conflicting features and audition link. Optimize several musical objectives separately, do not treat highest raw loudness as best.
Acceptance: known synthetic drop pairs and offsets, repeated drops, missed/ambiguous drop, half-time mapping, locks and unavailable files; no suggestion represented as verified until timeline constraints are checked; benchmark listening preferences and rejection reasons against random and simple key/BPM baselines.

### DJ-09 — Bass, vocal, rhythm and spectral overlap inspector (P1)
Inspect actual overlapping source windows under chosen rate, gain/EQ and pitch settings. Detect bass occupancy, kick/sub overlap and correlation/phase interaction from rendered signal when available; show band-specific masks and vocal activity overlap. Separate objective excess peaks, cancellation and timing offset from subjective clash warnings. Compare EQ swap, vocal-free cue, shorter blend, filter or offset alternatives. Unknown voice/key data must remain explicit.
Acceptance: known correlated/anti-correlated signals and different bass notes, independent vocal annotations, aligned/misaligned impulses, gains and EQ; compare rendered reference and approximation; blinded DJ clash judgments, precision/recall and false positives; no automated clipping or misleading acoustical claim.

### DJ-10 — Loop, edit and phrase-extension planner (P2)
Create non-destructive loop definitions in beats or seconds with explicit source endpoints, repetition count, entry/exit and crossfade preview; detect repeating candidates from recurrence and suggest short compatible sections. Support extending intros/outros, quick mixes, backspins/cuts as notes, and edits with cue metadata. Preview only local authorized audio. No original file modification.
Acceptance: exact loop duration under tempo changes, valid boundaries, final partial phrase, duplicate use, export/import round trip, click/discontinuity warning; generated repeating patterns and manual overrides; no drift after many repeats.

### DJ-11 — Transition graph and mix recipes (P2)
Graph nodes are tracks or sections, edges are saved or computed transition candidates with cue positions, tempo/key, duration, evidence and DJ rating. Search nearest playable successors, filter by constraints, pin trusted edges; distinguish measured features, estimated compatibility and personal preference. Store only bounded sparse top-K edges; invalidate dependent edges on feature/cue revision. Show alternate routes and not a single unexplained compatibility number.
Acceptance: deterministic tie rules, stable IDs, cache invalidation, locks and missing source handling, no duplicate edges; compare top-K retrieval and coverage against exhaustive small fixture; realistic 1k+ library benchmark and documented time/memory.

## C. Library intelligence and preparation

### DJ-12 — Smart crates and local search (P1)
Local tags, artist/title/version, BPM/key candidates, cues, subgenre, source quality, intensity, role (opener, roller, builder, peak, relief, closer), vocal/clean preference set by user, last-played, favorites, and custom ratings. Dynamic crates use saved AND/OR filters with explicit missing-value semantics. Multi-select and bulk edit with preview; no hidden overwrite of DJ metadata. Exact local duplicate detection, optional near-duplicate fingerprint later.
Acceptance: indexed deterministic results, missing/ambiguous metadata, duplicate/remix distinction, tags and multi-criteria sort, Unicode and paths treated as text, no network lookup by default; export crate and restore; 1k/10k track metadata benchmark.

### DJ-13 — Similarity and recommendation engine (P1 classical; P3 embeddings)
Find similar tracks by normalized tempo, rhythm, harmonic content, timbre, energy trajectory, local tags and structure; support similarity by selected dimension, contrasting alternatives, current section or entire track. Start with interpretable distances and user weights. Evaluate optional locally cached licensed embeddings; record model/normalization version and do not mix incompatible embedding spaces. Nearest-neighbor suggestions explain contributions; popularity not required.
Acceptance: scale normalization, missing feature handling, deterministic nearest neighbors, duplicate exclusion and diversity; compare against tag-only and BPM/key-only baselines using blinded pair preferences and recall@K/nDCG on DJ-labeled similarity. Validate retrieval latency, model rights and offline inference.

### DJ-14 — Mood and atmosphere maps (P2)
Expose user-entered mood tags and experimental estimated dimensions such as valence, arousal, darkness, warmth, atmospheric texture and intensity. Allow time-varying ratings and custom categories. Use two-dimensional library map, filters and contrast suggestions; never infer actual audience emotion or identity from source audio. Distinguish measured descriptors, self-report and model estimates.
Acceptance: held-out ratings with per-genre errors, disagreement, MAE/correlation and abstention; genre coverage and subjective labels documented; user tags preserved and model claims disabled until qualified.

### DJ-15 — Audio quality, gain and headroom report (P1)
Measure sample peak/RMS, flat/clipped-sample indicators, silent gaps, DC offset, stereo correlation, channel imbalance, file codec/sample rate/bitrate when actually available, and dynamic variation. Add LUFS and true peak only using qualified ITU-R BS.1770-compatible measurement; compare excerpt/whole track separately. Suggested *digital* gain offsets based on selected reference with explicit predicted peak headroom, never physical sound-level or venue-volume instructions. Optional preview normalization never changes source files. Warn that lossy codec artifacts or transcodes cannot reliably be proven from spectrum.
Acceptance: reference gain and phase fixtures, inter-sample peak and standardized loudness conformance tests, format metadata provenance, short/silent/clipped tracks, no false exact bit depth/codec inference. Verify headroom math and no audio modification without explicit export.

### DJ-16 — Track version / duplicate / metadata hygiene (P2)
Exact duplicates via content hash with user-controlled local matching; candidate near matches via approved local acoustic fingerprinting (different encodings, remasters, edits). Display conflicting tags, missing BPM/key, cue validity and version differences; allow relink without losing set references. No automatic deletion or overwrite.
Acceptance: exact duplicates across renamed files, distinct remix/version, re-encoded fixture, false-match threshold and manual confirmation; unresolved files remain references, not silently replaced.

### DJ-17 — DJ-library interchange (P1 M3U/CSV; P2 platform-specific)
Read-only import and new-file export of documented formats: CrowdRead JSON, M3U/M3U8, CSV; later documented rekordbox XML, Mixxx, Traktor, Serato/Engine DJ metadata and history where lawful and supported. Map external IDs, time units, BPM, key and cue type with versioned adapter, import preview and field-loss report. Relative/local path matching only with file selection; remote entries never auto-fetched. No proprietary database write-back by default.
Acceptance: independently generated valid/malformed fixtures, Unicode/escaping, duplicate basenames, unsupported schema, mixed paths and round trip within supported fields; no silent data loss or source-library modifications; document exact supported versions.

## D. Set planning, live preparation and review

### DJ-18 — Multi-objective and contingency set planner (P1)
Extend core plan with named goals: opener/closer, duration fit, controlled escalation, deliberate reset, rhythmic continuity, transition difficulty, style range, familiarity, variety, surprise and expected recovery. Preserve hard locks, requested tracks, forbidden pairs, time slot, tempo bounds and chosen transition styles. Generate several feasible alternatives rather than maximize a single energy number. Show objective tradeoffs, alternative ending, earlier/later peak, shortened/extended slot and recovery pivot; permit accept/reject/undo.
Acceptance: feasibility checked against exact played duration and overlaps, no lock violations, deterministic seed, unsatisfiable constraints explained; compare with greedy/random/simple baselines and independent DJs; bounded search, cached simulation under core target for 20 tracks.

### DJ-19 — Set coverage and musical storytelling dashboard (P2)
Summarize time by musical role/subgenre, BPM, key, repeated artists/tracks, time between drops, long high-intensity runs, structural contrast, tonal/rhythmic variety and transition type. Visualize narrative chapters, not a universal 'good DJ' score. Highlight why a pattern may conflict with the selected goal and show uncertainty. Separate actual observed facts from simulated fatigue.
Acceptance: exact counts and duration under repeats/overlaps, missing-label coverage, comparison on common scale, synthetic edge cases at window boundaries; user can disable metrics that conflict with creative goals.

### DJ-20 — Booth companion and quick alternatives (P2)
Read-only large-text view for current/next track, cue-in/out, phrase count, mix recipe, cue countdown, remaining slot, saved alternates and personal notes. Manual current-track/next selection, tap tempo and timing anchors; no automatic playback or device control needed. Fast local cache, optional offline assets, no blocking analysis during performance. Optional user-entered crowd response marker feeds separate observation record.
Acceptance: offline after verified asset preparation, keyboard/touch, 320px/200% zoom, visibility/suspend clock recovery, missing audio fallback, not relying on timing automation when unsynchronized; no autoplay or network dependency.

### DJ-21 — Practice mode and mix review (P2)
Rehearse planned transitions, store self-ratings and timing notes, record planned/actual cue choices manually or from supported history. Compare durations, cue errors, missed transitions, peaks/recovery windows and accepted suggestions. Optional user-initiated local mix recording/export of authorized audio after memory/format qualification. No unsolicited mic recording. A plan's simulated curve is not actual crowd behavior.
Acceptance: timestamp mapping, gaps, repeats, undo, consent/no capture until requested, safe playback/record stop, portable logs, independent usability study; do not claim performance grading beyond defined measures.

### DJ-22 — Personal preference learning (P2)
Learn from explicit likes, rejected suggestions, annotated transition quality, preferred keys/genres and historical choices. Begin with transparent editable weights and simple regularized ranking; update only with opt-in, preserve baseline, model provenance, reset/export/delete. No inference of sensitive traits or demographic profiling. Learn individual artistic taste, not universal crowd response.
Acceptance: hold out later decisions and entire sets; compare ranking against fixed weights and baseline, minimum feedback threshold and rollback; avoid training/test leakage and popularity bias, show uncertainty/small sample limits.

## E. Advanced research packs (P3; not required for core)

### DJ-23 — Stem-assisted analysis and creative layers
Allow user-provided stems initially. Evaluate local licensed separation model and memory/time budget before shipping separation; preserve synchronized source timeline, expose vocals/drums/bass/other estimates and artifacts, manual mute/gain audition; optional stem-aware transitions and clash estimates. Do not claim perfect isolation or distribute source audio.
Acceptance: stem summation/alignment, known synthetic sources and rights-cleared multitrack benchmarks, leakage/artifact listening tests and compute/memory limits; unavailable feature on unsupported device, no external uploads.

### DJ-24 — Recorded mix alignment and transition reconstruction
For user-supplied authorized recording and library, evaluate local feature-based subsequence alignment with tempo/key robustness. Recover possible track matches, overlap and cue timing with confidence/alternatives; manual mapping fallback. No web recognition, scraping or automatic source acquisition. Mark uncertain/unmatched segments, distinguish original recording time from set clock.
Acceptance: synthetic mixed excerpts and independent annotated real sets, match precision/recall, alignment error, false matching remixes, two-deck overlap, silence and unrecognized track; memory/runtime limits, no confident fabricated track names.

### DJ-25 — Genre packs and cross-genre bridges
Add independently validated house/techno, breakbeat/UK garage, hip-hop, dubstep, open-format and other genre packs based on actual coverage and owner priorities. Each specifies tempo/meter/structure priors, ambiguity behavior, transition styles and validation data. Explore half/double-time and intentional tempo bridges without forcing fixed tempo or phrase rules.
Acceptance: separate held-out results by genre, cross-genre cue and tempo feasibility, out-of-domain warnings, no claim of universal detector accuracy; default generic unknown mode.

### DJ-26 — Loop/sample and creative mashup compatibility research
Search local user library for repeated rhythmic or tonal motifs, compatible instrumentals/acapellas and saved loop regions, using local features and manual labels. Evaluate chord/tempo/phrase alignment and audition candidate overlays with clear source provenance; export recipe rather than remix distribution by default. No claim of legal clearance of samples.
Acceptance: generated repeats, transposed/tempo-shifted and unrelated motifs, false-positive reporting, bounded search, exact time mapping, local-only rights-aware export.

## Shared UX and testing

One unified Library → Analyze → Plan → Mix Lab → Booth → Review workflow, not 26 disconnected tools. All feature packs consume the same TrackAnalysis, BeatGrid, SetInstance, Scenario and provenance contracts. Version any additional tonal/activity series, saved edge, crate, preference model or adapter; invalid import must leave existing state unchanged. Distinguish requested, experimental, validated and unavailable states. Provide an accessibility-friendly text view, manual fallback, correction and undo. Optimize for DJ decision support rather than automated mixing replacing the artist.

See [RESEARCH.md](RESEARCH.md), [VALIDATION.md](VALIDATION.md), and [ROADMAP.md](ROADMAP.md).

## Integration order and crosswalk

Core CR-001–009 and CR-G basic post-set review are the initial functional release. DJ-01 and foundational DJ-02 are shared core prerequisites, not extra milestones. Complete core functional gates before dependent extensions; keep Mix Intelligence's existing priority and shared measurement contracts. Unavailable human data must not block deterministic musical features or justify a fabricated validation claim. Keep crowd scenarios explicitly experimental until validated. Then implement DJ-03–09, DJ-15 and DJ-18 (mixing pack, including existing Mix Intelligence requirements); DJ-11–13, DJ-16–17 (library pack); DJ-10/14/19–22 (workflow pack); DJ-23–26 (advanced research). Preserve CR-010–030 scheduling keys, merge overlap rather than open duplicate work. A roadmap records planned work, not an active automation.
