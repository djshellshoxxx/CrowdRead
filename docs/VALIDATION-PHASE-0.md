# Phase 0 — data collection checklist

Operational companion to VALIDATION.md. All audio and identifiable consent records stay local. Public repository contains only header templates, synthetic fixtures and specifically approved de-identified derivatives. Do not distribute copyrighted audio without permission. Record rights and provenance; consent/ethics review as applicable.

## 30 DnB tracks
Six each liquid, dancefloor/jump-up, neurofunk, jungle/old-school and minimal/deep (adjust strata before sampling). Include fakeouts, multi-drop, breakdown, halftime, sparse drums, tempo/key changes, vocals and different masters. Provide track ID, recording/artist group, version, genre, rights/provenance, duration, sample rate, channels, file format, tempo references with source, beat/downbeat times, key tonic/mode/Camelot or unknown and reference provenance. Use tracks.csv, events.csv. Keep paths private. Freeze artist/recording-family splits: 18 development, 6 tuning, 6 untouched test, stratified as feasible.

## 10 complete annotated tracks
Two per subgenre, 6 dev/2 tune/2 test within above split. Independently annotate all 30 tracks' drop events where feasible; fully label 10. Two independent DJ annotators for at least test subset. Source seconds to 0.1 s or finer; interval start/end, label intro/build/drop/breakdown/outro/bridge/cooldown/unknown, point drop onset/fakeout/beat/downbeat/tempo or key change, confidence 1–3, alternatives and notes. Preserve original labels and adjudication revisions; include no-drop cases. Use segments.csv, events.csv. Report one-to-one ±1 s precision/recall/F1, signed timing errors, uncertainty and abstention.

## Tension pilot
Use suitable accessible published time-aligned ratings if rights and stimulus definitions permit; Turrell et al. access is not confirmed. Otherwise recruit 10–15 consenting adult participants for an exploratory pilot. Select 20 routines/excerpts, 45–90 s, across the 10 annotated tracks with ≥15 s before and ≥10 s after a release or matched no-release event. Keep all excerpts from one track/artist group in its split. Pilot one practice excerpt (exclude); include a duplicate for within-person agreement, randomized/counterbalanced order. Record safe comfortable playback settings, exact stimulus version and source offset, familiarity and playback condition. Allow breaks and withdrawal. No microphone or audience surveillance.

Participant instruction: "Continuously indicate how much musical tension or anticipation you feel right now. 0 means no tension/anticipation; 100 means the strongest tension/anticipation you can imagine in this session. Rate anticipation, not loudness, liking, or urge to dance. There is no right answer. You may pause or stop at any time without penalty."

Use a local continuous slider logger at 10 Hz or faster with actual playback-clock timestamps, initial value, pause/seek, missingness and anonymized participant/session IDs. Log exact source time and trial order. Preserve raw samples; aggregate to 1 Hz after alignment. No ratings of paused or missing periods as zero. Optional liking, arousal, urge to move and familiarity collected separately after each trial, not simultaneous slider tasks. Store consent privately; confirm consent as a flag. Templates: excerpts.csv, sessions.csv, ratings.csv, post-excerpt.csv. Logger itself is not implemented.

Freeze exclusions, primary unshifted Pearson r per held-out track, MAE and Spearman, missingness, agreement, prespecified development-only 0–3 s lag sensitivity, track/participant clustered uncertainty. Phase 1 aspiration r ≥0.6 is not established and tiny holdout is inadequate for generalization. A listening pilot cannot validate audience fatigue or crowd prediction. Replicate with a larger independent dataset.

## Owner decisions / acceptance
Choose project license and MIR policy. Approve corpus and split, rights and reference ratings access or consented pilot, provide anonymized data. Confirm target browser/device matrix. Pass unit tests, clean build, actual WAV/MP3/FLAC import and corrupt/cancel/no-requests checks, mobile memory/accessibility. Do not proceed to Phase 1 without owner confirmation.
