# Local held-out drop evaluation (CR-005)

This offline CLI scores exported schema-v2 **default automatic** drop candidates against separately authored point references and optional adjudicated onset ranges. It does not analyze audio, authenticate rights, establish that a claimed model commit produced an export, or measure audience response. Freeze references and group assignments before tuning.

Run from the repository root with Node 22+:
```sh
node tools/evaluate-drops.mjs private/manifest.json private/export-a.json private/export-b.json > private/report.json
```
Keep private files outside version control; source fingerprints can identify recordings. Do not upload audio or evaluation files. Export one structure JSON per test recording from the pinned app build. Missing exports (including failed imports) stay in the manifest and count as missing evidence. Invalid/mismatched exports abort rather than silently disappearing.

## Manifest example (illustrative synthetic data, not real evidence)
```json
{
  "schemaVersion": 1,
  "referenceRevision": "synthetic-example-v1",
  "modelCommit": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "corpusKind": "synthetic",
  "tracks": [
    {
      "sha256": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      "recordingFamily": "family-1",
      "artistGroups": [
        "artist-1"
      ],
      "genre": "DnB",
      "rights": "Locally generated synthetic PCM",
      "annotationRevision": "example-labels-v1",
      "split": "test",
      "durationSec": 20,
      "analysisSampleRateHz": 22050,
      "labelStatus": "drops",
      "drops": [
        5,
        10
      ],
      "annotators": [
        "reviewer-a",
        "reviewer-b"
      ]
    }
  ]
}
```

Replace every example value with verified provenance before running a real evaluation. Include train/dev rows as well as test rows to detect cross-split recording and artist groups; assign all collaborators to artistGroups. Hash exact encoded audio bytes; reference duration is source duration and sample rate is analysis rate. Record licensing permission and annotation revision. Two distinct annotator identifiers are required for known test labels; the operator must ensure they really worked independently. Use labelStatus "no-drop" with [] only for an explicitly reviewed negative; use "unknown" with [] for unlabeled or unresolved tracks. A "drops" row requires distinct source-second onset points within duration. The CLI allows 20 ms duration mismatch for decode rounding; reject other mismatches, unknown hashes, duplicate exports, non-test exports and manual predictions. Unknown labels do not contribute false positives or negatives.

## Metrics and limitations
Fixed 0.25/0.5/1/2 s tolerances; ordered one-to-one maximum-cardinality matching minimizes total absolute timing error among such matches. Duplicate predictions can count as false positives, not repeated true positives. Micro precision, recall, F1, signed/absolute timing error, false positives per scored track, no-drop specificity and per-genre breakdowns are conditional on scored known tracks. Recall including missing uses all known reference events; coverage and unknown/missing counts are reported independently. Undefined ratios are null. An always-empty prediction baseline is reported. Strict point metrics are unchanged; optional interval metrics are reported separately. Optional reference-grid beat/bar scoring is separate from seconds and interval metrics; optional complete structure label scoring is described below; exploratory overall strict one-second cluster intervals are described below. Source hashes, model revision and rights declarations are not proof of authenticity or independence. Synthetic regression results do not qualify real audio. See VALIDATION.md for the full release gate.

## Frozen manifest and input receipts

Before inspecting held-out predictions, compute the SHA-256 of the exact manifest file bytes and record it independently in the study's private preregistration. For real-audio evaluation the CLI requires that recorded value:

```sh
node tools/evaluate-drops.mjs --manifest-sha256 YOUR_RECORDED_64_HEX_DIGEST private/manifest.json private/export-a.json > private/report.json
```

A mismatch aborts; even a whitespace change changes the fingerprint. Synthetic evaluations may omit the flag, in which case the receipt explicitly records that no expected digest was supplied. Every successful report records the manifest digest, byte length and sorted source/export digests without local file paths. These are reproducibility receipts, not signatures or evidence of when a manifest was frozen, of correct model execution, or of legal rights. Keep them private unless intentionally shared. Inputs are limited to 64 MiB per file and 256 MiB in total; large feature arrays are discarded after parsing rather than retained across exports. The frozen manifest binds both point references and any accepted onset ranges.

## Accepted onset ranges

A track may optionally include `dropOnsetRanges`, an array aligned to its original `drops` array (even if the point times are unsorted). Each entry is null for a point-only event or an object such as `{"startSec":4.8,"endSec":5.2}` for a canonical point at 5 seconds. Endpoints are source seconds, finite, inside the recording, strictly increasing, and must contain the canonical point. Distinct event ranges (including point-only events) must not touch or overlap; unresolved overlapping interpretations require adjudication or unknown status rather than ambiguous double counting. Freeze ranges before inspecting predictions. An interval represents one event, not multiple true drops or a confidence interval. Keep original annotator disagreements separately in private study records.

`metrics` retains strict point scoring. `intervalMetrics` separately scores against accepted intervals, with point fallback for events without a range; it is null if no known reference event has a range. At each fixed tolerance, error is zero within a range, negative before its start and positive after its end; the match still consumes one prediction and one event. Report interval and strict point metrics together, plus rangeReferenceEvents, scoredRangeReferenceEvents and rangeReferenceTracks. No observed audio, validation claim, or crowd prediction follows from this feature.

## Independent musical timing

Optional `referenceBeatGrid` is frozen with the manifest: `{"kind":"independent-adjudicated","beatsPerBar":3,"anchors":[{"timeSec":0,"beat":0},{"timeSec":5,"beat":10},{"timeSec":20,"beat":70}]}` illustrates a synthetic 20-second track with changing tempo and three annotated beats per bar. Anchors must be finite, strictly increasing in both coordinates, cover exactly 0 through durationSec, and define piecewise linear beat coordinates (fractional endpoint beats allowed). Use the independently adjudicated metrical level, not the detector BPM; all anchors must imply 15–600 beats/minute, and meter is an integer 1–32. Limit 10,000 anchors per track. Omit the field if the beat grid or fixed meter cannot be independently resolved, including changing meter; do not assume 4/4 or extrapolate. Variable tempo is represented by anchors; interpolation between them is an approximation. Retain original annotations separately.

`musicalTiming` reports strict point-event matching in annotated beat coordinates at ±0.5 beat, ±1 beat and ±1 bar (track-specific meter), with a 1e-9 beat numerical comparison allowance. Signed errors and mean absolute error use the reported unit, not seconds. No accepted onset ranges are used in this lane. Eligible known tracks must have a valid grid; missing-grid tracks are counted separately from missing exports, including negative tracks. Unknown labels remain excluded; missing exports reduce recallIncludingMissing. Metrics are null if no known tracks have grids. No-drop specificity is conditional on scored eligible negatives. Report musical metrics with existing full-cohort seconds and interval metrics; do not compare selectively covered subsets as if identical.

## Exploratory cluster uncertainty

The report adds `uncertainty` for overall strict point matching at ±1 second, not onset-range, musical-timing or per-genre metrics. Connected components of declared recording families and artist groups (including transitive collaborations and unknown-label rows) are the sampling units. Only components with known labels contribute; missing exports remain in coverage and recall-including-missing denominators. The deterministic 1,000-replicate percentile cluster bootstrap resamples whole components with replacement, using canonical source-hash order and a fixed seed. Counts are summed before computing micro ratios. It reports coverage, precision, conditional recall, F1, recall including missing and no-drop specificity; undefined denominators are never imputed. Each metric needs at least 10 denominator-contributing components and 950 valid replicates; constant replicate estimates are explicitly marked degenerate, not zero-width certainty. Quantiles use outward-rounded order-statistic indexes. No IDs or cluster membership are added to the report.

These are exploratory nominal 95% intervals under assumptions of independently sampled components and adequate declared grouping. Ten components is a conservative reporting floor, not a guarantee of adequate inference; nonrepresentative sampling, missing predictions, annotation error, model tuning, and shared artists/recordings omitted from the manifest are not resolved by bootstrapping. A synthetic fixture does not validate an audio detector. No prediction interval, crowd probability or population-generalization claim is made. Per-genre and other tolerance uncertainty remain future work.

## Application build revision

Production builds embed the exact checked-out Git HEAD if the project is at a Git root and tracked/untracked nonignored files are clean at configuration time. Development, dirty or unavailable Git builds export `buildRevision: null`. This is a checkout identifier, not a signature, proof of exact dependencies, or verification of ignored inputs; use a clean isolated checkout and retain build evidence. Do not manually edit the revision or predictions. Real-audio exports require matching `buildRevision` and frozen manifest; missing/null is allowed only for synthetic fixtures and explicitly counted as `unpinnedSyntheticExports`. Wrong or malformed non-null revisions abort for either corpus. Missing exports remain missing evidence. Legacy schema-v2 exports are usable for synthetic testing only.

## Independent full structure reference

Optionally add `referenceStructure: {"revision":"private-label-revision","annotators":["reviewer-a","reviewer-b"],"segments":[{"start":0,"end":4,"label":"intro"},{"start":4,"end":20,"label":"drop"}]}` to a 20-second manifest row. Freeze it with the existing manifest digest. Each partition must cover the exact source duration, have contiguous positive-duration intervals (at most 1,024), and use explicit labels: intro, ambient-intro, build, breakdown, drop, groove, cooldown, bridge, outro, ambient-outro, unknown, ambiguous. Test references require two distinct declared annotators; maintain their original independent labels and adjudication separately. No mapping between groove and drop or between ambient and ordinary sections is assumed.

The existing CLI adds a `structure` report only when reference structures exist. It uses only `defaultBaseline.segments` with candidate provenance, not edited top-level segments. Missing baseline partitions remain missing evidence; invalid supplied partitions abort. Source identity, split, duration, sample rate, build revision and frozen digest checks remain those of drop evaluation. The optional pilot preflight validates reference partition syntax but does not prove that independently reviewed structures exist or that labels are accurate.

Exact interval overlap durations form a confusion matrix on known reference spans. Unknown/ambiguous reference time is excluded and reported; unknown/ambiguous predictions on known time are counted as abstentions and incorrect labels. Report known-duration coverage, accuracy on scored known time, accuracy including missing and macro F1 over known classes appearing in the scored confusion matrix (including predicted-only classes). A permitted short decode rounding discrepancy is treated as uncovered unknown time, not as a stretched partition. One-to-one boundary matching excludes endpoints and reference tracks containing any ambiguous/unknown span; report 0.25/0.5/1/2 second metrics, median absolute timing error and recall including missing. At most ten million DP cells per tolerance across the scored structure corpus. Musical boundary scoring uses the same independent, fixed-meter reference grid as drop scoring, with separate half-beat, one-beat and one-bar tolerances and median absolute error in the specified unit. Tracks with ambiguous/unknown reference structure are excluded first; missing grids and missing exports are counted separately. No candidate tempo or downbeat is used. The same corpus boundary DP workload cap applies per tolerance. Independent annotator agreement, empirical audio evaluation and cluster uncertainty for full structures remain unqualified. Synthetic tests are not evidence of detector accuracy.
