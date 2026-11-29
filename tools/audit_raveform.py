"""Offline aggregate audit of Raveform functional annotations; never fetch audio.

The DnB phrase baseline uses reference tempo/downbeat metadata, not detected
features. It is deliberately an oracle-assisted annotation-only baseline.
"""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import zipfile

REVISION = "f0fbae800603608c7d7a4f860524888313f92395"
SHA256 = "10c97fa9213fe4ca032195e73b6a9d068c0d5ca8a8f603615bb1bdbabffb34de"
ARCHIVE_SIZE = 479239104
MAX_ANNOTATION_BYTES = 64 * 1024 * 1024
SOURCE = "https://huggingface.co/datasets/taejunkim/raveform"
SOURCE_PAPER = "https://doi.org/10.5334/tismir.288"


def finite(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def mean(xs):
    return statistics.mean(xs) if xs else None


def median(xs):
    return statistics.median(xs) if xs else None


def ratio(a, b):
    return a / b if b else None


def distribution(xs):
    return {
        "n": len(xs), "min": min(xs) if xs else None,
        "median": median(xs), "mean": mean(xs), "max": max(xs) if xs else None,
    }


def genre_key(value):
    return re.sub(r"[^a-z0-9]+", "", value.lower().replace("&", "and"))


def is_dnb(value):
    return genre_key(value) in {
        "drumandbass", "drumnbass", "drumbass", "dnb", "jungle",
        "liquiddrumandbass", "liquidfunk", "neurofunk", "jumpup",
        "drumandbassjungle",
    }


def read_archive(path, verify_pinned=False):
    path = Path(path)
    if path.stat().st_size > 550_000_000:
        raise ValueError("Archive exceeds 550 MB bound")
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    sha = digest.hexdigest()
    if verify_pinned and (path.stat().st_size != ARCHIVE_SIZE or sha != SHA256):
        raise ValueError("Archive does not match pinned Raveform size/SHA-256")
    with zipfile.ZipFile(path) as archive:
        matches = [
            entry for entry in archive.infolist()
            if entry.filename == "structures/segments.json"
            or entry.filename.endswith("/structures/segments.json")
        ]
        if len(matches) != 1:
            raise ValueError("Expected exactly one structures/segments.json member")
        entry = matches[0]
        if entry.file_size > MAX_ANNOTATION_BYTES:
            raise ValueError("Annotation member exceeds extraction bound")
        # Read only the expected JSON member in memory, never extract archive paths.
        with archive.open(entry) as member:
            contents = member.read(MAX_ANNOTATION_BYTES + 1)
        if len(contents) > MAX_ANNOTATION_BYTES:
            raise ValueError("Uncompressed annotation member exceeds bound")
        payload = json.loads(contents)
    if isinstance(payload, dict):
        if isinstance(payload.get("tracks"), list):
            payload = payload["tracks"]
        elif isinstance(payload.get("segments"), list):
            payload = payload["segments"]
        elif all(isinstance(v, dict) for v in payload.values()):
            payload = list(payload.values())
    if not isinstance(payload, list) or not payload or len(payload) > 5000:
        raise ValueError("Expected a nonempty annotation list of at most 5000 tracks")
    return payload, sha, entry.filename


def parse_track(raw):
    if not isinstance(raw, dict):
        raise ValueError("not_object")
    key, genre, duration, avg, fold = (
        raw.get("key"), raw.get("genre"), raw.get("duration"),
        raw.get("average_bpm"), raw.get("fold")
    )
    if not isinstance(key, str) or not key or not isinstance(genre, str) or not genre:
        raise ValueError("identity_or_genre")
    if not finite(duration) or not 0 < duration <= 86400:
        raise ValueError("duration")
    if not finite(avg) or not 20 <= avg <= 400:
        raise ValueError("average_bpm")
    if isinstance(fold, bool) or not isinstance(fold, int) or not 0 <= fold <= 100:
        raise ValueError("fold")
    tempos, sections = raw.get("tempos"), raw.get("sections")
    if not isinstance(tempos, list) or not tempos or not isinstance(sections, list) or not sections:
        raise ValueError("missing_annotations")
    prior = -2.0
    for tempo in tempos:
        if not isinstance(tempo, dict):
            raise ValueError("tempo_row")
        start, bpm, pos = tempo.get("start"), tempo.get("bpm"), tempo.get("beat_position_in_bar")
        if not finite(start) or not -1 <= start < duration or start <= prior:
            raise ValueError("tempo_order")
        if not finite(bpm) or not 20 <= bpm <= 400 or not isinstance(pos, int) or isinstance(pos, bool) or pos < 1:
            raise ValueError("tempo_fields")
        prior = start
    labels, drops, release_onsets = Counter(), [], []
    prior_end, prior_name = -1.0, None
    for section in sections:
        if not isinstance(section, dict):
            raise ValueError("section_row")
        name, start, end = section.get("name"), section.get("start"), section.get("end")
        if not isinstance(name, str) or not name:
            raise ValueError("section_label")
        if not finite(start) or not finite(end) or start < -0.05 or end <= start or end > duration + 0.1 or start < prior_end - 0.05:
            raise ValueError("section_range_or_overlap")
        label = name.strip().lower()
        labels[label] += 1
        if label == "drop":
            drops.append(max(0.0, start))
            # Consecutive annotated drop sections are distinct structure boundaries,
            # but need not be distinct tension-release events.
            if prior_name != "drop" or start - prior_end > 0.05:
                release_onsets.append(max(0.0, start))
        prior_name, prior_end = label, end
    first_tempo = tempos[0]
    stable = len(tempos) == 1 and first_tempo["beat_position_in_bar"] == 1
    return {
        "key": key, "genre": genre, "duration": duration, "bpm": avg,
        "fold": fold, "labels": dict(labels), "drop_boundaries": drops,
        "release_onsets": release_onsets, "stable_anchor": stable,
        "anchor": first_tempo["start"], "reference_bpm": first_tempo["bpm"],
    }


def first_drop(row):
    return row["release_onsets"][0] if row["release_onsets"] else None


def phrase_prediction(row, bars):
    if bars is None:
        return None
    time = row["anchor"] + bars * 240 / row["reference_bpm"]
    return time if 0 <= time < row["duration"] else None


def score_phrase(rows, predictions):
    scores = {}
    for key in ("one_second", "two_local_bars"):
        tp = fp = fn = no_drop_fp = 0
        errors = []
        for row, pred in zip(rows, predictions):
            truth = first_drop(row)
            tol = 1.0 if key == "one_second" else 480 / row["reference_bpm"]
            if pred is not None and truth is not None:
                errors.append(abs(pred - truth))
            matched = pred is not None and truth is not None and abs(pred - truth) <= tol
            tp += int(matched)
            fp += int(pred is not None and not matched)
            fn += int(truth is not None and not matched)
            no_drop_fp += int(truth is None and pred is not None)
        scores[key] = {
            "tp": tp, "fp": fp, "fn": fn, "no_drop_false_positives": no_drop_fp,
            "precision": ratio(tp, tp + fp), "recall": ratio(tp, tp + fn),
            "f1": ratio(2 * tp, 2 * tp + fp + fn),
            "absolute_error_when_both_exist": distribution(errors),
        }
    return scores


def choose_bars(train):
    rows = [r for r in train if first_drop(r) is not None]
    if not rows:
        return None
    # Fit only on training folds, never on the held-out fold.
    candidates = range(4, 129, 4)
    return min(candidates, key=lambda bars: (
        statistics.mean(abs(r["anchor"] + bars * 240 / r["reference_bpm"] - first_drop(r)) for r in rows),
        bars,
    ))


def summarize(payload):
    parsed, invalid, ids = [], Counter(), set()
    for raw in payload:
        try:
            row = parse_track(raw)
            if row["key"] in ids:
                raise ValueError("duplicate_key")
            ids.add(row["key"])
            parsed.append(row)
        except ValueError as error:
            invalid[str(error)] += 1
    if not parsed:
        raise ValueError("No usable annotated tracks")
    dnb = [r for r in parsed if is_dnb(r["genre"])]
    eligible = [r for r in dnb if r["stable_anchor"]]
    folds = sorted({r["fold"] for r in eligible})
    fit_by_fold = {fold: choose_bars([r for r in eligible if r["fold"] != fold]) for fold in folds}
    # Fixed 174 BPM and 32-bar baselines are hypotheses, not observed norms.
    fixed_bpm_errors = [abs(r["bpm"] - 174) for r in dnb]
    first_bars = [(first_drop(r) - r["anchor"]) * r["reference_bpm"] / 240
                  for r in eligible if first_drop(r) is not None]
    label_counts = Counter()
    for r in parsed:
        label_counts.update(r["labels"])
    def structural(rows):
        return {
            "tracks": len(rows), "average_bpm": distribution([r["bpm"] for r in rows]),
            "duration_sec": distribution([r["duration"] for r in rows]),
            "no_drop_tracks": sum(not r["drop_boundaries"] for r in rows),
            "annotated_drop_boundaries": sum(len(r["drop_boundaries"]) for r in rows),
            "distinct_drop_runs": sum(len(r["release_onsets"]) for r in rows),
            "drop_run_count_per_track": distribution([len(r["release_onsets"]) for r in rows]),
        }
    fixed = [phrase_prediction(r, 32) for r in eligible]
    fitted = [phrase_prediction(r, fit_by_fold[r["fold"]]) for r in eligible]
    return {
        "input_tracks": len(payload), "accepted_tracks": len(parsed),
        "rejected_tracks": sum(invalid.values()), "rejection_reasons": dict(sorted(invalid.items())),
        "genres": dict(Counter(r["genre"] for r in parsed).most_common()),
        "section_labels": dict(label_counts.most_common()),
        "folds": dict(sorted(Counter(r["fold"] for r in parsed).items())),
        "all": structural(parsed), "dnb": structural(dnb),
        "dnb_genres": dict(Counter(r["genre"] for r in dnb).most_common()),
        "dnb_fixed_174_bpm_baseline": {
            "n": len(dnb), "within_0_5_bpm": sum(e <= 0.5 for e in fixed_bpm_errors),
            "fraction_within_0_5_bpm": ratio(sum(e <= 0.5 for e in fixed_bpm_errors), len(dnb)),
            "absolute_error_bpm": distribution(fixed_bpm_errors),
        },
        "dnb_reference_anchor_phrase_baselines": {
            "eligible_single_tempo_first_downbeat": len(eligible),
            "excluded_noneligible_dnb": len(dnb) - len(eligible),
            "reference_first_drop_bars_assuming_4_4": distribution(first_bars),
            "reference_no_drop_tracks": sum(first_drop(r) is None for r in eligible),
            "fitted_bars_by_held_out_fold": fit_by_fold,
            "fixed_32_bars": score_phrase(eligible, fixed),
            "fold_held_out_fitted_bars": score_phrase(eligible, fitted),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--verify-pinned", action="store_true")
    args = parser.parse_args()
    rows, sha, member = read_archive(args.archive, args.verify_pinned)
    result = summarize(rows)
    result = {
        "dataset": "Raveform", "source": SOURCE, "paper": SOURCE_PAPER,
        "revision": REVISION if sha == SHA256 else None, "archive_sha256": sha,
        "annotation_member": member,
        "method": "Annotation-only audit; exact normalized genre tags, fixed 174 BPM and 32-bar 4/4 priors, held-fold-out phrase fitting with oracle reference tempo/downbeat. Consecutive drop sections collapsed into contiguous runs for first-release evaluation. No audio processed; not CrowdRead detection accuracy or crowd validation.",
        **result,
    }
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
