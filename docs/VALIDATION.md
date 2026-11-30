# CrowdRead — evaluation and validation protocol
Status: prospective protocol; no tests or empirical targets have yet been met. Freeze each evaluation before fitting; make reports reproducible and report negative results.

## Dataset and rights
Stage A synthetic deterministic PCM fixtures: impulses, kick/snare patterns, click grids at 87 and 174 BPM, variable tempo, pickup/anacrusis, intentional half/double time, frequency sweeps, pure tone chords, silence, noise, bass-only buildup, gradual filtering, fake drop, multi-drop, no drop, clipped waveform, stereo anti-phase, corrupt metadata, gain-shifted duplicates, and trimmed/overlapping transitions. Generate audio locally; never commit copyrighted recordings.
Stage B lawful locally available DnB corpus, initial target 30 tracks across liquid, neurofunk, jump-up, jungle and other relevant styles; annotate all drops and at least 10 complete structures as in original draft, expand before claims. Record source/version hash, duration, label provenance, rights and subgenre. Raveform is an independent potential benchmark only after version/license audit. No automated unauthorized media retrieval. Include easy and difficult examples; unknown/no drop cases cannot be discarded. Hold out by recording family, remix, artist when practical, not clips. Split dev/train/test with manifest fixed before tuning. For 30 tracks, report uncertainty and treat results as preliminary, not generalization.
Stage C perception pilot: original draft 10–15 participants, 20 DnB routines, continuous slider at 10 Hz. Small feasibility sample; counterbalance and randomize order, use legally playable excerpts, consistent comfortable playback settings, predefine exclusions, consent, anonymous IDs and withdrawal procedure. Collect genre familiarity/preferences, separate tension ratings vs urge to move and pleasure; avoid asking all continuous measures simultaneously. Replicate with larger sample sized from pilot variance; no claims about crowds from a listener pilot. Turrell data access unconfirmed. Any recruitment requires appropriate ethics review and consent as applicable.
Stage D optional field evaluation: volunteer DJs and independent consented aggregate observations across multiple sets/venues; not hidden audio/video or biometric tracking. Distinguish self-report, observer report, measured movement, dance-floor occupancy and engagement. Record missingness, alignment accuracy, session context and venue variation; no audience identification. Use event-level grouping and independent held-out sessions. A crowd rating is a subjective proxy, not ground truth of every attendee.

## Reference annotations
Use track source seconds, explicit beat/downbeat numbers and segment taxonomy: intro/ambient-intro, build, breakdown, drop, cooldown, bridge, outro/ambient-outro, ambiguous, unknown. A drop onset is a functional transition into core material, not just increased volume. Distinguish fakeout, second drop, drum-only or bass-only build, gradual entrance. Include accepted alternative boundary ranges, labels and annotator confidence. At least two independent annotators for test subset; adjudicate after preserving disagreement. One-to-one matches; don't count repeated predictions against one true event. Record exact audio edits and sample rate.

## Metrics and aspirational targets
| Task | Metric | Target and caveat |
|---|---|---|
| BPM | absolute error distribution, MAE/median, proportion within 0.5 BPM, strict and octave-tolerant accuracy | original ±0.5 BPM goal on stable 4/4 DnB; do not report only tolerant accuracy |
| Beat/downbeat | event precision/recall/F1, phase drift across played bars, downbeat confusion | report errors separately; BPM alone cannot qualify a transition |
| Drop | precision/recall/F1 at 0.25/0.5/1/2 s and beat/bar windows, signed timing error, false positives per track, no-drop specificity | original >90% recall within ±1 s; also target high precision, preregister thresholds before test |
| Structure | one-to-one boundary F1 and median deviation; macro-F1/time-weighted label confusion; annotator agreement | original ±2 bars boundary target; also report stricter tolerance |
| Key | exact tonal key, weighted near-key confusion, modulation/ambiguous coverage | never equate Camelot compatibility with guaranteed good mix |
| DSP | independent reference comparisons in physical units, gain and sample-rate tests | LUFS/true peak requires BS.1770 reference qualification; RMS not LUFS |
| Tension | per-track and per-listener Pearson/Spearman, MAE, timing error, between-listener agreement, held-out confidence intervals | original r >= 0.6 on held-out tracks; constant series handled explicitly, no post-hoc unrestricted time shift |
| Scenario model | time-ordered held-out event/venue ratings, directional pairwise ranking, MAE vs naive model, interval coverage/width when calibrated | no accuracy target without a valid outcome; require incremental performance over baseline and report uncertainty |
| Transition | cue error, bar-phase error, rendered-audio overlap/clipping indicators, blind pairwise DJ preference | compare to BPM/key-only and manually planned baselines |
| Recommendations | lock/length constraints satisfied, objective delta vs original, user preference, accept/undo rate | no forced swap; no same-objective score as sole evidence of real utility |
| UI/performance | median/p95 re-simulate for 20 tracks <500 ms goal; decode latency, memory, cancellation, accessibility | benchmark named desktop/mobile browsers and corpus lengths; 3–5 DJs usability pilot |
Report denominator, failed imports, abstention rate and metrics conditional on coverage. Bootstrap at track/participant/session cluster level as appropriate. Keep test split blind to threshold tuning. For field data compare constant, intensity-only, no-fatigue and full model. Distinguish statistical uncertainty about mean from interval for individual/new set. Scenario envelopes are not probabilities, never labeled 95% confidence unless independently calibrated.

## Acceptance and regression matrix
- DSP: finite inputs and missingness, gain invariance for relative features, resample drift, short files, long files, stereo cancellation, tempo candidates, out-of-band peaks, manual edit precedence.
- Timeline: repeated track IDs with unique instances, cue trim, rate changes, overlapping playback, double drop, loop, fade tails, empty/zero-length segments, undo/redo, precise source-to-set mapping.
- Models: same source/settings/seed reproduce results; state within bounds, variable time step sensitivity, silence/unknown distinction, no invented release event, no reset of fatigue at a detected drop, monotonicity only where documented and appropriate, extreme sliders safe; compare lower/upper uncertainty assumptions.
- Optimizer: lock invariants, fixed duration, no hidden edit, no duplicate suggestion, objective improvement and trade-offs reproducible, return no candidate when infeasible; tests for local minima and diversity.
- Privacy: no network requests containing audio/filenames/project contents, no telemetry, share preview, import treats strings as text, delete local data and invalidate cache, microphone off by default.
- Browser: Chromium/Firefox/WebKit and Android/iOS smoke tests; keyboard and reduced-motion, 320px and desktop, high contrast, offline reload after cache, storage quota and corrupted files; actual supported codecs displayed. Use local assets only.
- CI reports exact commit, dataset manifest, split, dependency versions, model settings, device/browser, metric denominators, known failures; never use a test pass to claim unmeasured audience accuracy.

## Research-to-release gate
Publish a versioned model card with scope, features, training/test provenance, baselines, performance by subgenre, intended uses, failure modes, coverage and limitations. Separate release flags for analysis, tension, scenario and recommendation. No crowdsourced aggregation service is needed for MVP; user can export consented local feedback explicitly. No human study, external data acquisition, calibration or browser benchmark has been performed by writing this protocol.

## Mix Intelligence extension
[Detailed research, fixtures, and qualification requirements](MIX_INTELLIGENCE.md#9-qualification). Add actual WAV/FLAC/MP3 and Ogg Vorbis/Opus decode plus preview tests; verified native vs local fallback paths; mono/stereo, 44.1/48 kHz, common PCM bit depths, VBR, codec timing, malformed media and browser matrix. Add time-frequency complementarity, alternating/simultaneous overlap, phase reinforcement/cancellation, bass continuity, EQ filter response, rendered-vs-approximate power, narrow resonance and prolonged brightness tests. Separate measured audio defects from subjective musical preference; evaluate actual audio render with randomized level-matched comparisons, held-out recording families and style goals. No clinical fatigue inference or absolute SPL claims. Report preference, technical quality, listening-comfort ratings and crowd-state model outcomes separately.

## Stage B pilot declaration preflight (CR-005)

Before opening any test predictions, prepare a private manifest as described in [DROP_EVALUATION.md](DROP_EVALUATION.md). For each track add `pilot: {"subgenre":"liquid","challenges":[],"completeStructureRevision":null}`. Allowed subgenres: liquid, neurofunk, jump-up, jungle, other-dnb; challenge tags: fake-drop, halftime, tempo-change (independently adjudicated, not detector outputs). Use a private revision identifier only when a complete source-time structure record actually exists, otherwise null. Keep original annotations, adjudication and rights records separately, with no personal identifiers in the manifest.

```sh
node tools/evaluate-drops.mjs --pilot-preflight private/manifest.json > private/preflight.json
```

This offline preflight reuses the evaluator's manifest and split-leakage validation, accepts no predictions, emits the exact manifest fingerprint and aggregate counts, and exits 2 for incomplete declared coverage (invalid input throws). Planning minima: 30 total tracks, all five style buckets, at least 10 known test tracks in at least 10 connected artist/recording clusters, at least one reviewed positive and negative, known test representation of each challenge, and 10 declared complete structures across the corpus. These are conservative pilot logistics thresholds, not accuracy claims or a statistically powered study; no fixed split ratio is imposed. Report unknowns, test style coverage and negatives; do not discard difficult or failed recordings. The preflight cannot verify rights, actual audio, label independence, structure completeness or correct model execution. Manually verify these before recording the digest in independent private preregistration; then use the existing frozen-manifest scoring CLI. No actual data is acquired or scored by this tool.

## Stage B local source byte verification

Before freezing or opening predictions, run the declaration preflight above and separately verify every locally available encoded recording:

```sh
node tools/pilot-source-files.mjs private/manifest.json private/source-paths.json > private/source-receipt.json
```

Create source-paths.json locally as a JSON object mapping each exact manifest SHA-256 to the trusted local recording path (relative to the mapping file's directory or absolute). Do not use path maps supplied by untrusted parties; only point at recordings you have permission to read. Keep all three files private and outside Git. A report binds the manifest byte digest and reports one row per manifest index (zero-based) with verified, mismatch, unmapped or unreadable status, plus file sizes when readable. Exit 0 means all mapped source bytes match; exit 2 means incomplete/mismatched evidence; exit 1 means invalid input. Hashes are streamed in 1 MiB chunks, with a 2 GiB limit per recording and at most 300 rows. The tool does not decode audio or establish legal rights, label independence, correctness of model execution, timestamp authenticity or empirical qualification. Verify the receipt digest equals the preflight and preregistered digest, keep original rights/annotations separately, and retain failed rows rather than silently excluding recordings.
