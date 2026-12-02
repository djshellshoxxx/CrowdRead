# CrowdRead

<a href="https://djshellshoxxx.github.io/circuitdriftlabs/"><img src="public/cdl-mark.svg" alt="Circuit Drift Labs" width="48" height="48"></a>

[Explore Circuit Drift Labs](https://djshellshoxxx.github.io/circuitdriftlabs/) · [Project index](https://djshellshoxxx.github.io/circuitdriftlabs/#projects)

**A local-first, evidence-informed DJ set planner and musical energy simulator.**

CrowdRead helps DJs explore how track structure, tension and release, transitions, pacing and recovery might shape the experience of a set. Drum & bass is the initial validation domain; other genres require separate evidence and evaluation.

> Development status: experimental Phase 1 audio analysis and research. CrowdRead is not yet a validated predictor of real-world audience behavior.

## Planned experience

- Import local WAV, Ogg Vorbis/Opus, MP3 and FLAC tracks; inspect waveform, tempo candidates, beat grid, key, loudness, spectral features and editable structural cues.
- Visualize musical tension, release, groove and intensity separately, rather than equating loudness with audience enjoyment.
- Plan actual played portions, cue points, tempo changes, overlapping transitions and double drops.
- Compare set versions, lock tracks, choose artistic goals and evaluate alternative sequencing.
- Assess the actual overlapping cue regions of a transition: beat/phrase fit, harmonic compatibility, complementary frequency bands, EQ-assisted blending, headroom and prolonged relative brightness; audition locally rendered alternatives.
- Explore plausible audience-response scenarios with adjustable context and uncertainty.
- Export cue sheets and portable projects; compare plans with actual set history and optional private feedback.

## Principles

- Static GitHub Pages application, with local audio processing and no required backend or account.
- Music analysis, listener-response hypotheses and observed crowd feedback are distinct evidence layers.
- No numerical confidence claims until calibrated on appropriate held-out data. Unvalidated scenario ranges are labeled as such.
- Manual correction and DJ intent take priority over automatic recommendations.
- No upload of audio, filenames, set history or feedback by default; share and export explicitly.
- Source and model versions, provenance, limitations and reproducible evaluation accompany each result.

## Documentation

- [Product and engineering specification](docs/SPECIFICATION.md)
- [Research evidence and gaps](docs/RESEARCH.md)
- [Mix Intelligence: music theory, spectral blending, EQ and listening comfort](docs/MIX_INTELLIGENCE.md)
- [Validation protocol](docs/VALIDATION.md)
- [Implementation roadmap](docs/ROADMAP.md)
- [Set Quality Intelligence: research, rubric and visual review](docs/SET_QUALITY.md)
- [Expanded DJ capability specifications (DJ-01–DJ-26)](docs/DJ_FEATURES.md)
- [Supplemental DJ research and experiments](docs/research/DJ_EXTENSIONS.md)

## Development

Phase 0 includes a single-file waveform and experimental BPM/key reference backend. Run `npm install`, `npm test`, `npm run build`, and `npm run preview` (Node >=22.12). See [Phase 0 implementation notes](docs/PHASE-0.md) and [validation collection templates](docs/VALIDATION-PHASE-0.md). Phase 1 has owner approval; the scientific validation gate remains open. No live deployment is claimed yet.

Part of [Circuit Drift Labs](https://djshellshoxxx.github.io/circuitdriftlabs/).

Planned Pages address (once configured): https://djshellshoxxx.github.io/CrowdRead/

License: to be selected by the repository owner. External code, models, datasets and audio require separate license verification.

The DJ expansion covers editable beatgrids and cues, tonal/rhythmic matching, dynamic sound profiles, transition recipes, double-drop search, audio quality, smart crates, library similarity, contingency planning, practice/review, interoperability and advanced local research packs. The core remains first; see the dependency gates in the expanded feature specification.

### Set Quality Lab (research prototype)

The local-only manual comparison page at `public/set-quality/` visualizes eight independent reviewer dimensions, five ordinal levels, unknown coverage, genre/slot guidance and A/B priorities. It is a research annotation aid, not an automatic quality score. After a successful Pages build, the relative route is `set-quality/`. Automatic diagnostics depend on the core timeline and Mix Intelligence qualification; see the [specification](docs/SET_QUALITY.md).

### Technique Intelligence (experimental)

The local audio workbench adds reviewable acoustic candidates and annotations for MCs, vocals, scratching, reversing, rewinds, glitch/stutter, rises, drops, breakdowns and effects. It graphs repetition and editable hypothetical response scenarios, not audience predictions. See [research and evaluation](docs/research/TECHNIQUE_INTELLIGENCE.md). Phase 1 authorized; empirical validation remains open.

### Workspace foundations (Phase 3A, incremental)

See [Phase 3A workspace design and acceptance checklist](docs/PHASE-3A.md). The shell work extends the existing Phase 0 single-track analyzer while retaining the manual source timeline and without enabling unimplemented crowd features.

### Structure and tension laboratory (experimental)

[Phase 1 design and validation](docs/PHASE-1.md): one-second rhythm/flux features, multiscale local similarity, candidate sections, separate tension/release/intensity traces, editable drop cues, inspectable parameters and export. No crowd-response calibration or Phase 2 completion claimed.
