# CrowdRead — implementation roadmap and feature catalog
Status: planned, not implemented. Preserve original seven components; expand where value and evidence justify. Dependencies determine order; original 16-week plan is aspirational, not an estimate of completed work.

## P0 — core engineering (first usable release)
| ID | Deliverable | Acceptance |
|---|---|---|
| CR-001 | Vite/TypeScript static shell; Pages build and deployment workflow; relative assets; local theme | local build/test; project URL verified when configured; no required network services |
| CR-002 | Local file library, decode probes, waveform, cue editor, worker job lifecycle | supported files decode; unsupported fail with reason; cancel; memory bounded; manual tags |
| CR-003 | Versioned project schema, local save/export/import | roundtrip, corrupt input rejected, no audio persisted by default |
| CR-004 | Beat/tempo candidates, manual grid, key estimates and spectral features | benchmark synthetic/real authorized corpus; strict and tolerant tempo metrics |
| CR-005 | Structural segmentation and drop inspection | all drop candidates, labels/uncertainty; one-to-one held-out event metrics; manual correction |
| CR-006 | Set timeline, reorder, locks, play durations, overlap, rate mapping | deterministic source-to-set mapping, loops and double drops, accessible UI |
| CR-007 | Tension/groove/intensity traces; experimental scenario engine | independent curves, evidence labels, baseline comparisons, bounded deterministic simulation |
| CR-008 | Goal-based comparison, warnings, candidate suggestions | actual constraints respected; before/after objective delta and no automatic modifications |
| CR-009 | Print cue sheets, local JSON sharing, booth view | readable export; privacy preview; version compatibility |
P0 gate: each completed path tested and evidence provenance available. Manual planning can ship before reliable automation.

## Mix Intelligence — priority extension
Owner prioritizes how good mixes actually sound, frequency-band mixing and sustained treble warnings. [Normative design and research](MIX_INTELLIGENCE.md). CR-002 now includes mandatory WAV/Ogg Vorbis+Opus/MP3/FLAC decoder qualification. CR-010/011/016/022 own transition UI, double-drop, musical compatibility and audition tests; the new IDs below own complementary deliverables, not duplicate UI.

| ID | Priority | Deliverable and acceptance |
|---|---|---|
| CR-031 | P0 | Cue-local multiresolution spectral profiles, level-aware band complementarity, simultaneous vs alternating activity; synthetic bands/phase/quiet fixtures |
| CR-032 | P0 | Actual overlap assessment with beat, downbeat, phrase, local chroma, rhythm and EQ-aware band competition; missing evidence and explanation |
| CR-033 | P0 | Editable 3/4-band EQ, gain and crossfade policies; local rendered audition, compare estimates to actual audio and check headroom |
| CR-034 | P0 | Set-level relative presence/treble/harshness timeline and sustained-brightness warnings; reference and duration explicit, no medical threshold |
| CR-035 | P1 | Directional compatibility matrix and alternate cue/track recommendations, bounded search, intentional mixing styles and verified A/B |
| CR-036 | P1 | Recorded mix import, spectrum and quality timeline; source attribution only with reliable aligned history |
| CR-037 | P1 | DnB transition evaluation corpus, blinded preference and comfort study, model ablation, rights/consent and independent holdout |

Implement CR-031 after audio DSP; CR-032 after timeline/beat/structure; CR-033 and CR-034 alongside transition planner. Release incremental manual and technical tools before preference calibration. Prioritize this subsystem alongside the set planner; no arbitrary good/great score until validated against style-specific goals.

## P1 — differentiated features, practical first
CR-010 **Transition microscope:** zoom both waveforms with phrase/grid alignment, cue markers, overlap and fade envelopes; warn potential bass masking, vocal collision (only if a qualified detector exists), phase drift, clipping or conflicting structural changes. Audition local rendered previews; pitch-lock limitations explicit.
CR-011 **Double-drop planner:** explore beat/bar-aligned overlapping drops and alternative cue offsets; compare local low-band energy, rhythm patterns and render checks, never assume two high-energy tracks sound good together.
CR-012 **Set shape designer:** draw target intensity and tension separately, choose steady groove vs waves/progressive/peak-time/closing, preserve deliberately quiet sections; report constraint and objective trade-offs. Compare duration uncertainty.
CR-013 **What-if laboratory:** swap tracks, change cue, shorten breakdown, extend groove, change mix length or scenario parameters; show aligned difference by set time and source event, before/after metrics; version and undo.
CR-014 **Emergency crate:** preplan locally available alternatives for crowd lower/higher activation, time remaining, style change, skipped track or unexpected request; constraints on cue readiness and tempo; manual DJ decision, no live audience inference.
CR-015 **Set pacing diagnostics:** counts/spacing of drops, build-to-release ratio, time spent in sustained high intensity, consecutive similar patterns, contrast and phrase lengths; descriptive facts and optional experimental flags, not a mandatory ideal drop frequency.
CR-016 **Harmonic and rhythmic fit:** configurable circle-of-fifths/Camelot display, tempo/pitch shift and rhythmic compatibility, local uncertainty, modulation and intentional dissonance; no hard rejection on key alone.
CR-017 **Library explorer:** group by descriptors and user tags, local similarity search, cue availability, duration, genre and novelty; reveal comparable tracks; exclude duplicate versions only when user chooses. A two-dimensional map must explain distortion and preserve accessible table.
CR-018 **Performance review:** ingest manually entered actual cues, timestamps and local DJ history via documented adapters (first one after sample/license review). Align actual/plan; tag observed reactions and uncertainty; compare next set, export private research data only by explicit action.
CR-019 **Personal response presets:** opt-in user ratings, show per-context histories and sample sizes; compare global vs personal parameters on held-out sessions. Keep data local; don't silently learn from uploaded library.
CR-020 **Show preparation:** set slot duration, opener/closer anchors, warmup/headliner/handoff goals, fallback sequences, alternate endings, cue-sheet, offline booth checklist. Validate actual playback length including overlaps.
CR-021 **Teaching/debug mode:** explain energy and tension differences, evidence source links, per-feature plots, corrected cues, model-version comparison; confidence diagnostics, analysis coverage and failure details.
CR-022 **Blind comparison:** render two local transition excerpts or plans with randomized labels, record user preference and reason; export opt-in aggregated comparisons without audio.

## P2 — experimental / deferred until justified
CR-023 Optional on-device stem separation or vocal/drum detection, only after model license, mobile performance and quality checks; compare baseline, do not upload audio.
CR-024 Genre adapters for house, techno, halftime, dubstep, garage and other styles: obtain genre-specific corpus and qualify separate performance, never silently apply DnB prior.
CR-025 Optional local recognition/relinking of user-owned tracks with fingerprint; metadata-only import/export adapters for supported DJ software and versioned BoothBuddy contract. No unverified proprietary format writes.
CR-026 Optional consented aggregate live-feedback inputs and post-set alignment research; no recording, person identification, hidden sensing or absolute prediction by default.
CR-027 Calibrated uncertainty and learned audience response: only after adequate independent data. Use validation protocol; model cards, ability to disable, compare simple baselines. No public confidence percentages based on a simulator alone.
CR-028 User-defined narrative/emotional arcs using locally entered tags and qualified descriptors; distinguish music-expressed affect from listener-felt affect. Evaluate with preference task.
CR-029 Multi-objective optimization (beam search/local search with bounded budgets) and diversity-aware alternatives; deterministic no-service baseline first. Compare regret/constraint failures and preference, not maximizing a single "energy" score.
CR-030 Research mode: export versioned de-identified annotations, synthetic fixture generator, benchmark runner, reproducible model comparisons; no published raw audio or participant-identifying data.

## Execution sequence
1. Complete documentation and owner license decision; acquire lawful references and define fixture schemas in parallel with static shell.
2. Implement manual-first local file library and timeline. Build unit tests before inference. Pick permissively licensed baseline or owner-approved WASM adapter. Test import memory and codec limitations early.
3. Benchmark beats/onsets and multiscale structure; compare simple baselines. Deliver manual correction before attempting accuracy claim.
4. Build tension and groove proxies, scenario simulator and explainability; show nonprobabilistic scenario envelopes. Validate against accessible perception data or a consented pilot.
5. Deliver transition inspector, double-drop, comparison, goal planner and exports; evaluate with real DJs.
6. Post-set feedback and research evaluation; ship calibrated updates only after held-out evidence.

## Work governance
One issue/PR per cohesive milestone, reuse existing branches and avoid competing implementations. Start every worker by checking main, open changes and task ownership; don't overwrite prior documents. Record exact source revision, changed behavior, tests and blockers. Small code changes with tests, no weakened assertions. No deployment status claim until actual Pages load verified. No feature-completion or accuracy percentage without measurable acceptance evidence. Keep research claims updated with links, model versions and dataset provenance.

## DJ workbench expansion — core-first sequencing

See [DJ_FEATURES.md](DJ_FEATURES.md) for DJ-01–DJ-26, detailed acceptance criteria and the crosswalk. Existing CR and Mix Intelligence requirements remain canonical; reuse shared components instead of duplicate implementations. Research/test design can occur ahead of implementation. Core CR-001–009 plus basic CR-G manual history/review come first, including foundational beatgrid and cue editing. Preserve Mix Intelligence priorities and the required audio-format compatibility.

After core functional gates: (1) DJ-03–09, DJ-15 and DJ-18 mixing, harmony/rhythm, transition and set planning; (2) DJ-11–13 and DJ-16–17 library, graph and interchange; (3) DJ-10/14/19–22 workflow, loop, mood, booth, review and learning; (4) DJ-23–26 advanced research. Retain original CR-010–030 work IDs and consolidate overlap. Crowd validation blockers must not stop deterministic musical features; label unvalidated scenarios honestly. No autonomous execution or deployment is implied.

## Set Quality Intelligence (SQ-01–SQ-12)

See [SET_QUALITY.md](SET_QUALITY.md) and [comparative DJ-set research](research/DJ_EXTENSIONS.md). The independent manual visual review aid is a Phase 0 research instrument; it does not implement core DSP or unlock Phase 1. Complete prior core and Mix Intelligence prerequisites before automatic diagnostics. Reuse existing audio/timeline visual-lab modules. Next: measured timing/phrase/overlap evidence, intent-aware time-aligned warnings, A/B, independent reference cohort distributions and optional learned preference estimates only after qualification. Popularity is a separate exposure-dependent research outcome, not a set-quality label.
