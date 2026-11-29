# Phase 0 — audio foundation and CDL integration

Status: Phase 0 foundation approved by the owner on 2026-11-29; see PHASE-1.md for the authorized continuation. See canonical SPECIFICATION.md, RESEARCH.md, ROADMAP.md and VALIDATION.md. This document narrows the first implementation milestone; it does not replace those documents.

## Implemented scope
Vite + TypeScript shell; single-file local decode to 22,050 Hz; mono waveform extrema; Worker-based FFT, log spectral flux and normalized-autocorrelation tempo candidates (55–220 BPM); spectral peak chroma and Krumhansl–Schmuckler key profiles with Camelot mapping. Silence abstains; candidates and octave ambiguity are not calibrated probabilities. No folder library, segmentation, tension, crowd simulation, cue editing or sharing is implemented.

## Layout
- index.html: accessible controls, navigation, CSP.
- src/style.css: local CDL colors, 8px grid, monospace readings, orange notch, teal signal, responsive panels.
- src/main.ts: decoding, canvas, bounded import and cancellation.
- src/analysis.worker.ts: transferable PCM and result protocol.
- src/dsp.js + dsp.d.ts: pure deterministic reference backend.
- tests/dsp.test.mjs: synthetic fixtures; existing tools/ retains drop evaluator.
- validation/templates/: CSV study and annotation schemas.
- Future src/audio/, src/model/, src/planner/, src/export/, src/ui/, tests/browser/: create only as implementations begin.
- docs/VALIDATION-PHASE-0.md: corpus and participant collection instructions.

## Development
Node >=22.12. npm install; npm test; npm run build; npm run preview. The production preview is the privacy-check target (development tooling is not a production runtime). Exact direct package versions are pinned; generate and commit package-lock.json when installation is possible, then switch CI to npm ci. No Python or runtime npm dependencies. Set Settings > Pages > Build and deployment > Source to GitHub Actions, then run Deploy Pages after a green main build. Relative base supports /CrowdRead/. Production CSP allows only local code and assets, forbids fetch/XHR/WebSocket; normal navigation to CDL is explicit. No CDN, external fonts, analytics or telemetry. Offline reload is not yet implemented. Parent navigation links https://djshellshoxxx.github.io/circuitdriftlabs/ and /#tools; parent listing must not be advertised as live until app deployment is verified.

## Backend decision and limitations
Essentia.js is a strong MIR candidate but AGPL-3.0 licensing needs an owner decision; repository license is not selected. The native Web Audio + reference DSP baseline is independently inspectable, and MIT Meyda is a future feature-extractor candidate. No third-party runtime library has been bundled. Tonal profiles are described in https://rnhart.net/articles/key-finding/ . Validate true DnB accuracy before adopting thresholds. Whole-track mono downmix can hide stereo cancellation and local modulations; percussion, noise, half/double ambiguity and tempo changes may produce poor estimates. 128 MiB and 12-minute limits are provisional; decoder allocation precedes duration check, so this is not a hard decoded-memory bound. Clear/cancel terminates the worker and rejects stale results; Web Audio decode itself is not interruptible. Scores and multiple candidates should be interpreted as hypotheses.

## Evidence and phase gate
Solberg & Jensenius (2016) motivates separating drop timing and movement; Turrell et al. (2025) motivates continuous tension measurements; groove research (Witek et al., 2014, https://doi.org/10.1371/journal.pone.0094446) motivates measuring urge to move separately. DJustify and patent US8865993B2 are candidate architecture/feature references, not validation. Vigilance-decrement and density assumptions cannot calibrate crowd response from audio; see canonical research notes for evidence limits. Phase 1 engineering is authorized; empirical gates and deployment remain separate. Verify build, real browsers and codecs, cancellation/invalid data, network and mobile memory, then supply corpus/annotations and suitable tension reference data. No scientific or deployment qualification is claimed by synthetic tests.
