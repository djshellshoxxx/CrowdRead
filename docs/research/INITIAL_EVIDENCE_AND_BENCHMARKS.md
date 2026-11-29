# Evidence review and research ledger
Updated 2026-11-29. Initial targeted review of published abstracts, dataset documentation and technical references; not a systematic review or completed replication. Include peer-reviewed original EDM/MIR studies, dataset papers, technical documentation; label preprints and indirect evidence. No fabricated data or citations. Research question: which observable features and transitions help predict track structure, felt tension, movement desire and set pacing, and where is evidence insufficient?

## R1 Tension and release
Turrell, Halpern, Bannister, Chai-Wi-Ting & Javadi (2025), Music Perception 42(3), 256–268. https://doi.org/10.1525/mp.2024.aa004 ; repository https://kar.kent.ac.uk/106400/
34 listeners gave continuous felt-tension ratings, followed by affect ratings. Build tension rose and fell around anticipated drops; greater tension did not reliably establish peak pleasure. Implication: separate tension and pleasure/activation, compare trajectory and timing rather than maximizing tension. Access to raw participant traces not verified; request lawful access or run consented pilot, do not claim data acquired.

Solberg (2014), Dancecult 6(1). https://doi.org/10.12801/1947-5403.2014.06.01.04
Descriptive music analysis links uplifters, drum rolls, spectral changes, bass/drum removal and return with expectancy. Supports features and contrast hypotheses, not calibrated weights. Compare explicit trajectories, not just static brightness.

Solberg & Dibben (2019), Music Perception 36(4), 371–389. https://eprints.whiterose.ac.uk/id/eprint/145911/
24 participants listened to four break-routine excerpts and a comparison excerpt; reports and physiological measures relate structural changes to intense affect. Limited stimuli and setting; no full-set forecast.

Solberg & Jensenius (2019), Musicae Scientiae 23(1), 111–134. https://doi.org/10.1177/1029864917712345
29 participants in three groups danced to a 10-minute mix in a lab-like club. Increased movement/synchronization after drops supports testing rhythm reinstatement and release. Not a venue-scale fatigue calibration. 

## R2 Groove and bass
Witek et al. (2014), PLOS ONE 9(4), e94446. https://doi.org/10.1371/journal.pone.0094446
Web ratings of funk drum breaks indicate an intermediate syncopation optimum for pleasure and movement desire. Genre/stimulus and individual preferences matter. Treat a quadratic/other flexible curve as a prior; compare against monotonic and constant baselines. Onset density is not itself syncopation; estimate metrical accent violations with explicit grid uncertainty. 
Cameron et al. (2022), Current Biology 32(21), R1222–R1223. https://doi.org/10.1016/j.cub.2022.09.035
Live concert VLF intervention found increased motion. Playback system, room and physical stimulation matter; file sub-bass fraction does not measure what attendees experience. No sound pressure recommendations or health claims.

## R3 MIR and DJ structure
Kim, Kim, Kim & Nam (2026), TISMIR 9, 131–143. Raveform. https://doi.org/10.5334/tismir.288
4,902 mix links, 56,873 unique track links, 1,423 manually annotated tracks, 53,780 transitions. Techno dominates; DnB represented. Annotated popular tracks may be biased toward familiar repertoire; use genre and popularity slices. Dataset archive listing: https://huggingface.co/datasets/taejunkim/raveform/tree/main (CC BY 4.0 tag, ~479 MB). Schema: https://raveform.netlify.app/. Archive and exact license/terms not independently audited/downloaded; links and annotations do not license underlying audio. Map dataset drop section start to punctual drop event while retaining original label and annotation source. Pin dataset revision and folds, group duplicate releases/artists to avoid leakage, audit DnB subset and cue completeness.
Vande Veire & De Bie (2018), EURASIP JASMP. https://doi.org/10.1186/s13636-018-0134-8
Integrated DnB-focused DJ system; authors report 91% fully correct annotations in their evaluation of 160 and an additional 220 songs. Result is not transferable to CrowdRead or drop-specific recall. Examine phrase priors, downbeat estimation, structural cue selection and transition suitability; verify source code license before reuse.
Foote (2000), novelty-based audio segmentation; explanatory implementation https://www.audiolabs-erlangen.de/resources/MIR/FMP/C4/C4S4_NoveltySegmentation.html
Compare local feature vectors across boundaries using checkerboard novelty. Repetition complements novelty; constrain compute and compare to simpler energy-change baseline. 
Ortiz & Leider (2015), AES convention paper 224. https://aes.org/publications/elibrary/elibrary-page/?id=17900
Direct drop-detection research. Abstract verified; full methods and reported results not assessed. Obtain full text before reproducing.
US8865993B2 https://patents.google.com/patent/US8865993B2/en
Describes beat-aligned transient and ambient frequency-band energy attributes. Patent is technical disclosure, not peer-reviewed validation or permission to practice claims. Do not reproduce claimed implementation without license/status/appropriate review; independently benchmark established MIR features.
Sowula & Knees (2024), Mosaikbox, ISMIR. https://zenodo.org/records/14877463
Candidate for transition/beat-grid follow-up; source separation and transition compatibility distinct from audience behavior. No source/model imported.
Hsu et al. (2026), DJustify preprint. https://arxiv.org/abs/2610.33434
Pop DJ planning with propose/verify/repair loop. Unreviewed and different genre; adapt general candidate verification pattern, not claimed listening-test performance. 
Raffel et al. (2014), mir_eval. https://mir-evaluation.github.io/mir_eval/ 
Standard MIR metric reference; use offline evaluation, separate strict and metrical-level tempo/beat scoring.

## R4 Fatigue, context and uncertainty
Warm, Parasuraman & Matthews (2008), Human Factors 50(3), 433–441. https://doi.org/10.1518/001872008X312152
Review of vigilance tasks, attentional workload and task-induced stress; domain is sustained monitoring, not dancing. Cannot justify festival/warehouse fatigue rates, density thresholds or time-of-night preferences. Explicitly uncalibrated scenario priors. Collect independent set-level observation data and compare baseline models. A high-confidence drop annotation does not reduce latent crowd uncertainty by itself.

## R5 Browser implementation
https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData : complete buffer decoding, resampled to context rate. Feature extraction records actual decoded rate and tests supported formats by browser, no guaranteed AIFF/FLAC support on every device.
https://github.com/MTG/essentia.js : WASM/JS MIR library, AGPL-3.0 listed. License compatibility and dependency benchmarking required before integration; repository owner has not chosen project license. Do not bundle third-party assets yet. Evaluate dependency-free DSP baseline against verified WASM alternatives; unverified 'librosa.js' is not an approved dependency.

## Open research queue (ordered)
1. Audit Raveform access, annotation agreement, DnB counts, exact folds and missing drop types; source rights, no redistribution of commercial audio.
2. Obtain Turrell continuous ratings lawfully; determine sampling, stimuli, alignment, and availability.
3. Compare DnB onset/tempo and drop methods with multiple releases/subgenres, no-drop/false-drop tracks and manual edits.
4. Compare listener rating predictors using participant/track grouped holdouts; account for repeated measures, rating lag, music familiarity.
5. Conduct transition studies (phrase alignment, bass overlap, tempo change, familiarity, abruptness), including intentionally abrupt mixes.
6. Define independent crowd-response observations and consented DJ feedback; distinguish self-reported energy from motion, engagement and exertion. Fit bounded models with set/venue holdouts only after data exists.
7. Evaluate model portability across subgenres and contexts; publish failed experiments, effect uncertainty, ablation, drift and model-card history.

---

# Validation protocol v0.1
All thresholds are prospective acceptance targets from the owner plan or explicitly proposed here. No measured accuracy yet.

## Corpus
Start with 30 rights-cleared DnB tracks across liquid, neurofunk, jump-up and jungle; add rollers, halftime, ambient intros, no-drop tracks, double/fake drops and irregular phrases. At least 10 fully labeled, all drop-event labeled. Record source ID, recording/version, license/permission, subgenre, length, annotator and revision. Synthetic tones/pulses for unit tests only; no commercial audio in Git. Grow corpus before product accuracy claims. Use independent annotators, written definitions, disagreement and adjudication; group same release/edit/artist and DJ set where relevant to avoid cross-split leakage. Freeze holdout before tuning. Raveform public annotations may supplement after license, access and domain audit; do not download audio from links without rights.

## Track gates
Tempo: strict fraction within ±0.5 BPM on annotated steady 4/4 DnB, MAE and error percentiles; report half/double separately, beat F and downbeat accuracy separately. Key: exact tonic/mode, relative/parallel errors and abstention/coverage; manual key edits.
Structure: one-to-one boundary match in seconds and ±2 local bars; report precision/recall/F1, median absolute time error, over/under-segmentation, per-class confusion and no-drop false positives. Drop events: >90% recall at ±1 s target; proposed paired precision >=90%, report recall/precision/F1, confidence intervals and coverage/abstention. Never count one predicted event twice; abstained reference events count as missed. Report per-track macro and pooled micro metrics, subgenre slices and denominator. 30 tracks is a pilot, not definitive proof; size holdout for uncertainty.
Features: synthetic sine, silence, stereo/antiphase, amplitude changes, low/high frequency mixtures and pulse trains; compare to reference FFT/RMS and known timestamps. Check windowing, DC removal, units, partial seconds, sample-rate changes, decoder failures.

## Tension study
Use Turrell traces only with lawful access and compatible stimulus metadata. Otherwise consented feasibility pilot 10–15 listeners, ~20 DnB break excerpts, 10 Hz slider, randomized/counterbalanced order and hearing comfort; allow withdrawal, pseudonymous identifiers, no identifying recordings. Record time origin, input sampling and missing values; standardize alignment and any lag correction on development data only. Pilot size does not establish generalization. Compare energy-only, segment-only and full-feature models. Held-out track Pearson r >=0.6 as original proposal, plus MAE, rank correlation, peak timing, within-person/track summaries, bootstrap by participant/track and confidence intervals. Avoid treating serially correlated samples as independent. Separate felt tension, pleasure, arousal and desire to move. No claims that ratings establish actual crowd energy.

## Simulation gates
Synthetic tests: determinism, all values finite/bounded, silence/no data, long sets, repeating track occurrences, rate mapping, overlap, partial seconds, resets, decay/recovery, timeline alignment, rolling drop counting, locked positions, stable ties, no improvement means no suggestion. Check invariants under extreme parameter values, empty and oversized input. <500 ms 20-track precomputed simulation target; measure p50/p95 over repetitions with runtime and device, not including analysis. Scenario spread initially parameter sensitivity only. To label a band probabilistic, define outcome, fit/calibrate on training/validation and test nominal coverage on untouched sets; crowd feedback optional and never inferred from acoustic confidence. Compare constant, intensity-only and fatigue-free baselines. Require held-out DJ/venue/set generalization and report rank stability. No crowd safety conclusions.

## UX and deployment gates
Browser matrix: Chromium, Firefox, Safari/WebKit; Android Chrome/iOS Safari; local-file loading errors, memory and cancellation, keyboard reordering, focus and accessible names, mobile, print, offline/no request leakage. 3–5 DJ feasibility sessions: build one-hour set, identify and investigate a potential pacing issue; record task time, usefulness 1–7, ability to explain uncertainty, success/failure. Follow with larger study before generalizing. GitHub Pages subpath smoke test and assets all local. Validate import schema, lengths, finite values, bounds, version and references; text-only rendering and clear local data function.

## Reporting
Every experiment: commit, dataset revision/license, split, configuration, random seed, runtime/device, exact metric definition, sample counts, failures, result artifact and limitations. Track targets vs measured values separately. Never weaken tests to pass.

## Coordination
This annex records independent evidence review and detailed validation proposals. The canonical specification and roadmap on main take precedence; integrate requirements only after checking for overlaps. No experimental measurements have been produced.

## Executable benchmark baseline (2026-11-29)

- [Evaluator](../../tools/evaluate-drop-events.mjs) and [tests](../../tools/evaluate-drop-events.test.mjs) are on main. Run `node --test tools/evaluate-drop-events.test.mjs` with Node 22+; no dependencies.
- Ordered one-to-one dynamic programming maximizes the number of matched drop events within the tolerance, then minimizes total absolute timing error. Duplicate predictions remain separate; no-drop false positives and abstentions are counted. Precision/recall with zero denominators and F1 for two empty event lists are null, not perfect scores. Aggregate TP/FP/FN for micro metrics. Reference and estimate arrays must be sorted finite seconds in [0,86400] and contain at most 1000 events each; default tolerance is 1 s. This evaluates detections; it does not detect drops or establish audio accuracy.
- Local Node 22.16.0: initial missing-module test failed as expected; added timestamp-limit test failed before bounds fix; final 8/8 tests passed, including 250 deterministic small-case comparisons to an exhaustive chronological matcher. Published source/test Git blob IDs were verified identical to the locally tested files: 603caaddfc88d1c0f97b1a0783f0fbface9e0910 and 5a67f9d7b144289658e3b3366069c8eb5dd448ce. No browser test or empirical dataset evaluation yet.
- Next: reconcile latest main and active worker scope, implement local audio import/waveform and feature extraction, generate rights-free synthetic fixtures, build cue annotation UI and a manifest-driven benchmark runner consuming this evaluator. Confirm the project and dependency licenses before integrating third-party libraries or models. Avoid duplicating the canonical docs now on main.
