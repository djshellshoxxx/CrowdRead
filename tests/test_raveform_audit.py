import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from tools.audit_raveform import parse_track, read_archive, summarize


def track(key="x", fold=0, bpm=174, genre="Drum & Bass", drop=True):
    sections = [
        {"name": "intro", "start": 0, "end": 20},
        {"name": "buildup", "start": 20, "end": 40},
        {"name": "drop" if drop else "bridge", "start": 40, "end": 60},
        {"name": "drop" if drop else "outro", "start": 60, "end": 90},
        {"name": "outro", "start": 90, "end": 100},
    ]
    return {"key": key, "genre": genre, "duration": 100, "average_bpm": bpm,
            "fold": fold, "tempos": [{"start": 0, "bpm": bpm, "beat_position_in_bar": 1}],
            "sections": sections}


class AuditTests(unittest.TestCase):
    def test_consecutive_drop_boundaries_are_not_duplicate_release_events(self):
        row = parse_track(track())
        self.assertEqual(row["drop_boundaries"], [40, 60])
        self.assertEqual(row["release_onsets"], [40])

    def test_real_genre_filter_no_drop_and_invalid_coverage(self):
        bad = track("bad"); bad["average_bpm"] = float("nan")
        report = summarize([track("a"), track("b", 1, 170, drop=False), track("c", 1, genre="Techno"), bad])
        self.assertEqual(report["accepted_tracks"], 3)
        self.assertEqual(report["rejected_tracks"], 1)
        self.assertEqual(report["dnb"]["tracks"], 2)
        self.assertEqual(report["dnb"]["no_drop_tracks"], 1)
        self.assertEqual(report["dnb_fixed_174_bpm_baseline"]["within_0_5_bpm"], 1)
        self.assertEqual(report["dnb_reference_anchor_phrase_baselines"]["fixed_32_bars"]["one_second"]["no_drop_false_positives"], 1)

    def test_fold_held_out_fitting(self):
        a, b = track("a", 0), track("b", 1)
        a["sections"] = [{"name":"intro","start":0,"end":22}, {"name":"drop","start":22,"end":100}]
        b["sections"] = [{"name":"intro","start":0,"end":66}, {"name":"drop","start":66,"end":100}]
        report = summarize([a,b])
        fits = report["dnb_reference_anchor_phrase_baselines"]["fitted_bars_by_held_out_fold"]
        self.assertEqual(fits[0], 48)
        self.assertEqual(fits[1], 16)

    def test_duplicate_key_and_overlapping_sections_are_reported(self):
        a, b = track(), track("y")
        b["sections"][1]["start"] = 18
        report = summarize([a, a, b])
        self.assertEqual(report["accepted_tracks"], 1)
        self.assertEqual(report["rejection_reasons"], {"duplicate_key": 1, "section_range_or_overlap": 1})

    def test_archive_reads_exact_member_not_other_paths_and_verifies_pin(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "raveform.zip"
            with zipfile.ZipFile(path, "w") as z:
                z.writestr("dataset/structures/segments.json", json.dumps([track()]))
                z.writestr("../ignored.txt", "must not extract")
            rows, digest, member = read_archive(path)
            self.assertEqual(len(rows), 1)
            self.assertEqual(len(digest), 64)
            self.assertEqual(member, "dataset/structures/segments.json")
            self.assertFalse((Path(tmp).parent / "ignored.txt").exists())
            with self.assertRaises(ValueError):
                read_archive(path, True)


if __name__ == "__main__":
    unittest.main()
