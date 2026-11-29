"""EDM-CUE annotation-only cue-grid baselines. No audio or source rows exported."""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import statistics

REV = "9def8d53f22ff9e49ec8978128e22b9d2bb7738e"
SOURCE = "https://huggingface.co/datasets/disco-eth/edm-cue"
HASHES = {
    "train": "8dc7d05a0d7536d3f46871aa0d9b37ea421629b137318099bf14a2ab55b14543",
    "test": "eebde91f292df9657f8ded8b809b5311d458c2aaeb2afceef3b6dec8c63b9c55",
    "valid": "eebde91f292df9657f8ded8b809b5311d458c2aaeb2afceef3b6dec8c63b9c55",
}
PERIODS = (4, 8, 16, 32)
TOLERANCES = (.1, .5)

def finite(v):
    return isinstance(v, (float, int)) and not isinstance(v, bool) and math.isfinite(v)

def fraction(n, d):
    return n / d if d else None

def tag(value):
    return re.sub(r"[^a-z0-9]+", "", value.lower().replace("&", "and"))

def parse(row):
    d, g, cues = row.get("duration"), row.get("beat_grid"), row.get("cue_pts")
    if not finite(d) or not 0 < d <= 1800 or not isinstance(g, dict):
        raise ValueError("duration_or_grid")
    bpm, start, beat = g.get("bpm"), g.get("start_pos"), g.get("init_beat")
    if g.get("time_sig") != "4/4" or not finite(bpm) or not 30 <= bpm <= 350 or not finite(start) or abs(start)>60 or not isinstance(beat, int) or isinstance(beat, bool) or beat not in (1,2,3,4):
        raise ValueError("meter_or_beat_metadata")
    if not isinstance(cues, list) or not cues or len(cues)>100 or any(not finite(c) or not 0<=c<=d for c in cues):
        raise ValueError("invalid_cue")
    id_ = row.get("id")
    if not isinstance(id_, int) or isinstance(id_,bool):
        raise ValueError("invalid_id")
    artist = row.get("artists")
    genre = row.get("genre")
    tags = sorted({tag(x) for x in genre if isinstance(x,str) and tag(x)}) if isinstance(genre,list) else []
    step = 60 / bpm
    return {"id": id_, "artist": artist.strip().casefold() if isinstance(artist,str) else "",
            "tags": tags, "bpm": bpm, "duration": d, "beat": step,
            "anchor": start-(beat-1)*step, "cues": sorted(set(cues)),
            "duplicate_cues": len(cues)-len(set(cues))}

def parse_split(rows):
    seen, parsed, invalid = set(), [], Counter()
    for raw in rows:
        try:
            row = parse(raw)
            if row["id"] in seen:
                raise ValueError("duplicate_track_id")
            seen.add(row["id"])
            parsed.append(row)
        except ValueError as e:
            invalid[str(e)] += 1
    return parsed, dict(invalid)

def grid(row, bars, phase=0):
    bar = 4 * row["beat"]
    origin = row["anchor"] + phase * bar
    delta = bars * bar
    k0 = math.ceil(-origin / delta - 1e-9)
    k1 = math.floor((row["duration"]-origin)/delta + 1e-9)
    return [max(0., min(row["duration"],origin+k*delta)) for k in range(k0,k1+1)]

def match_count(ref, pred, tolerance):
    # Ordered intervals; greedy earliest feasible matching maximizes cardinality.
    i = j = matches = 0
    while i < len(ref) and j < len(pred):
        if pred[j] < ref[i]-tolerance:
            j+=1
        elif ref[i] < pred[j]-tolerance:
            i+=1
        else:
            i+=1; j+=1; matches+=1
    return matches

def score(rows, bars, phase, tol):
    tp = fp = fn = 0
    for r in rows:
        pred = grid(r, bars, phase)
        k = match_count(r["cues"], pred, tol)
        tp+=k; fp+=len(pred)-k; fn+=len(r["cues"])-k
    return {"tracks":len(rows), "tp":tp, "fp":fp, "fn":fn, "precision":fraction(tp,tp+fp),
            "recall":fraction(tp,tp+fn), "f1":fraction(2*tp,2*tp+fp+fn)}

def phase_distance(t, origin, step):
    return abs((t-origin)/step - round((t-origin)/step))*step

def describe(rows):
    if not rows:
        return {"tracks":0,"cues":0}
    gaps = [(b-a)/(4*r["beat"]) for r in rows for a,b in zip(r["cues"],r["cues"][1:])]
    cues = sum(len(r["cues"]) for r in rows)
    aligned = {}
    for name,mult in (("beat",1),("bar",4),("8_bars",32),("16_bars",64)):
        n = sum(phase_distance(c,r["anchor"],r["beat"]*mult)<=.1 for r in rows for c in r["cues"])
        aligned[name] = {"n":n,"fraction":fraction(n,cues)}
    gap_periods = {}
    for k in (4,8,16,32):
        n = sum(abs(g/k-round(g/k))*k<=.1 and round(g/k)>=1 for g in gaps)
        gap_periods[str(k)] = {"n":n,"fraction":fraction(n,len(gaps))}
    return {"tracks":len(rows),"cues":cues,"duplicate_exact_cues":sum(r["duplicate_cues"] for r in rows),
            "median_cues":statistics.median(len(r["cues"]) for r in rows),
            "median_bpm":statistics.median(r["bpm"] for r in rows),
            "median_adjacent_cue_gap_bars":statistics.median(gaps) if gaps else None,
            "adjacent_cue_gaps":len(gaps),"grid_alignment_within_point1s":aligned,
            "adjacent_gap_multiple_within_point1bar":gap_periods,
            "empty_genre_tags":sum(not r["tags"] for r in rows),
            "genre_tag_counts_nonexclusive":dict(Counter(t for r in rows for t in r["tags"]).most_common())}

def summarize(splits):
    parsed, coverage = {}, {}
    for name, raw in splits.items():
        parsed[name], bad = parse_split(raw)
        coverage[name] = {"input":len(raw),"accepted":len(parsed[name]),"rejected":bad}
    train, test, valid = (parsed[n] for n in ("train","test","valid"))
    if not train or not test:
        raise ValueError("Empty training or test cohort")
    train_ids, test_ids, valid_ids = ({r["id"] for r in part} for part in (train,test,valid))
    train_artists = {r["artist"] for r in train if r["artist"]}
    independent = [r for r in test if r["id"] not in train_ids]
    artist_holdout = [r for r in independent if r["artist"] and r["artist"] not in train_artists]
    # Treat test as evaluation only; validation is audited for duplication, never used to choose the prior.
    # Fit only the global spacing/phase on training, using predeclared 0.5s F1.
    training = []
    for bars in PERIODS:
        for phase in range(bars):
            s = score(train,bars,phase,.5)
            training.append((s["f1"] if s["f1"] is not None else -1,bars,phase))
    best = max(training,key=lambda v:(v[0],-v[1],-v[2]))
    choices = [(f"fixed_{p}_bars",p,0) for p in PERIODS]+[("training_selected",best[1],best[2])]
    cohorts = {
        "train":train,
        "test_excluding_train_ids":independent,
        "test_unseen_exact_artist_string":artist_holdout,
        "train_explicit_dnb_tag":[r for r in train if "drumandbass" in r["tags"]],
        "test_explicit_dnb_tag":[r for r in independent if "drumandbass" in r["tags"]],
    }
    return {"coverage":coverage,
            "split_overlap":{"train_test_track_ids":len(train_ids&test_ids),
              "train_valid_track_ids":len(train_ids&valid_ids),"test_valid_track_ids":len(test_ids&valid_ids),
              "test_valid_same_id_set":test_ids==valid_ids,
              "test_rows_with_seen_exact_artist_string":sum(bool(r["artist"]) and r["artist"] in train_artists for r in independent)},
            "selected_training_prior":{"bars":best[1],"phase_bars":best[2],"train_f1_point5s":best[0]},
            "cohorts":{name:{"description":describe(rows),
                "scores":{label:{"bars":bars,"phase_bars":phase,**{str(t):score(rows,bars,phase,t) for t in TOLERANCES}}
                          for label,bars,phase in choices}} for name,rows in cohorts.items()}}

def main():
    import pyarrow.parquet as pq
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("directory",type=Path)
    args=ap.parse_args()
    splits={}
    observed={}
    for name,digest in HASHES.items():
        path=args.directory/f"{name}-00000-of-00001.parquet"
        if path.stat().st_size>2_000_000:
            raise ValueError("Unexpected file size")
        observed[name]=hashlib.sha256(path.read_bytes()).hexdigest()
        if observed[name]!=digest:
            raise ValueError("SHA-256 mismatch: "+name)
        p=pq.ParquetFile(path)
        if p.metadata.num_rows>6000:
            raise ValueError("Unexpected row count")
        splits[name]=p.read(columns=["id","artists","duration","genre","beat_grid","cue_pts"]).to_pylist()
    result={"dataset":"EDM-CUE","paper":"https://arxiv.org/abs/2407.06823","source":SOURCE,
            "revision":REV,"sha256":observed,"test_valid_identical_bytes":observed["test"]==observed["valid"],
            "method":"Annotation-only audit. Provided reference beat grids (not detected from audio); candidate grids every 4/8/16/32 bars from first downbeat, training-only global spacing/phase selection by 0.5 s micro-F1. Test excludes train IDs, extra exact-artist-string sensitivity subset (not guaranteed artist/recording disjoint). Unannotated plausible cues may count as false positives; this is annotation agreement, not musical quality. No audio processed.",
            **summarize(splits)}
    print(json.dumps(result,indent=2,allow_nan=False))

if __name__=="__main__":
    main()
