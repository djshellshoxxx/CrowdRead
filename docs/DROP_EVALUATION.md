# Local held-out drop evaluation (CR-005)

This offline CLI scores exported schema-v2 **default automatic** drop candidates against separately authored point references. It does not analyze audio, authenticate rights, establish that a claimed model commit produced an export, or measure audience response. Freeze references and group assignments before tuning.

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
Fixed 0.25/0.5/1/2 s tolerances; ordered one-to-one maximum-cardinality matching minimizes total absolute timing error among such matches. Duplicate predictions can count as false positives, not repeated true positives. Micro precision, recall, F1, signed/absolute timing error, false positives per scored track, no-drop specificity and per-genre breakdowns are conditional on scored known tracks. Recall including missing uses all known reference events; coverage and unknown/missing counts are reported independently. Undefined ratios are null. An always-empty prediction baseline is reported. Point references only: accepted alternative ranges, beat/bar windows, confidence intervals and complete structure label scoring remain future work. Source hashes, model revision and rights declarations are not proof of authenticity or independence. Synthetic regression results do not qualify real audio. See VALIDATION.md for the full release gate.

## Frozen manifest and input receipts

Before inspecting held-out predictions, compute the SHA-256 of the exact manifest file bytes and record it independently in the study's private preregistration. For real-audio evaluation the CLI requires that recorded value:

```sh
node tools/evaluate-drops.mjs --manifest-sha256 YOUR_RECORDED_64_HEX_DIGEST private/manifest.json private/export-a.json > private/report.json
```

A mismatch aborts; even a whitespace change changes the fingerprint. Synthetic evaluations may omit the flag, in which case the receipt explicitly records that no expected digest was supplied. Every successful report records the manifest digest, byte length and sorted source/export digests without local file paths. These are reproducibility receipts, not signatures or evidence of when a manifest was frozen, of correct model execution, or of legal rights. Keep them private unless intentionally shared. Inputs are limited to 64 MiB per file and 256 MiB in total; large feature arrays are discarded after parsing rather than retained across exports. The evaluator remains point-reference only.
