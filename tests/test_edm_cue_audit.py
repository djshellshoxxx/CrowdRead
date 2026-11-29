import unittest
from tools.audit_edm_cue import parse, grid, match_count, score, summarize

def row(i, artist="A", cues=None, beat=1):
    return {"id":i,"artists":artist,"duration":64,"genre":["Drum & Bass"],"beat_grid":{"bpm":120,"start_pos":1.0 if beat==3 else 0.0,"init_beat":beat,"time_sig":"4/4"},"cue_pts":[8,16,24,32] if cues is None else cues}

class TestCueAudit(unittest.TestCase):
    def test_grid_accounts_for_nonfirst_initial_beat(self):
        r=parse(row(1,beat=3))
        self.assertEqual(r["anchor"],0)
        self.assertEqual(grid(r,8),[0,16,32,48,64])
    def test_one_to_one_matching_and_boundaries(self):
        self.assertEqual(match_count([1.,1.1],[1.05],.1),1)
        self.assertEqual(match_count([1.,2.],[1.5,2.5],.5),2)
    def test_unmatched_predictions_count(self):
        s=score([parse(row(1))],4,0,.1)
        self.assertEqual(s["tp"],4)
        self.assertEqual(s["fp"],5)
        self.assertEqual(s["fn"],0)
    def test_repeated_test_and_valid_not_double_counted(self):
        test=[row(2,"B")]
        result=summarize({"train":[row(1)],"test":test,"valid":test})
        self.assertTrue(result["split_overlap"]["test_valid_same_id_set"])
        self.assertEqual(result["cohorts"]["test_excluding_train_ids"]["description"]["tracks"],1)
    def test_excludes_train_track_ids_and_reports_invalid_rows(self):
        bad=row(9,cues=[float("nan")])
        result=summarize({"train":[row(1),bad],"test":[row(1),row(2,"C")],"valid":[row(1)]})
        self.assertEqual(result["coverage"]["train"]["accepted"],1)
        self.assertEqual(result["coverage"]["train"]["rejected"],{"invalid_cue":1})
        self.assertEqual(result["split_overlap"]["train_test_track_ids"],1)
        self.assertEqual(result["cohorts"]["test_unseen_exact_artist_string"]["description"]["tracks"],1)
    def test_nonfinite_grid_rejected(self):
        r=row(1);r["beat_grid"]["bpm"]=float("nan")
        with self.assertRaises(ValueError):parse(r)
if __name__=="__main__":unittest.main()
