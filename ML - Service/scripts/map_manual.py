"""Tahap 1: cocokkan klip manual ke nomor kalimat skrip + bangun metadata_manual.csv.

Whisper (Groq large-v3, tanpa prompt) HANYA dipakai untuk memetakan klip -> nomor skrip.
transcript_ref selalu diambil dari skrip_rekaman.txt.
API key dibaca dari env GROQ_API_KEY (tidak pernah dicetak/ditulis).
"""
import csv
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.optimize import linear_sum_assignment

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import wer  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
AUDIT = ROOT / "data" / "manual_audit.csv"
SCRIPT = ROOT / "data" / "manual" / "skrip_rekaman.txt"
CACHE = ROOT / "data" / "manual" / "mapping_whisper_cache.json"
MAP_CSV = ROOT / "data" / "manual" / "mapping_table.csv"
META_OUT = ROOT / "data" / "manual" / "metadata_manual.csv"
SET_OF = {"arthur": 1, "juan": 2, "brandon": 3}
MODEL = "whisper-large-v3"
CLIP_TH = 0.99
CLIP_LIMIT = 0.005
# kalimat yang menyebut uang -> dikeluarkan dari dataset
MONEY_EXCLUDE = {("arthur", 20), ("juan", 20)}


def parse_script():
    sets, cur = {}, None
    for line in SCRIPT.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        m = re.match(r"Set (\d+)", line)
        if m:
            cur = int(m.group(1)); sets[cur] = {}; continue
        m = re.match(r"(\d+)\.\s*(.+)", line)
        if m and cur:
            sets[cur][int(m.group(1))] = m.group(2).strip()
    return sets


def transcribe(path, cache):
    key = str(path)
    if key in cache:
        return cache[key]
    from groq import Groq
    client = Groq(api_key=os.environ.get("GROQ_API_KEY"))
    for attempt in range(3):
        try:
            with open(path, "rb") as f:
                out = str(client.audio.transcriptions.create(
                    model=MODEL, file=f, language="id", response_format="text")).strip()
            cache[key] = out
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
            time.sleep(3.5)
            return out
        except Exception as e:
            print(f"  [retry {attempt + 1}] {type(e).__name__}")
            time.sleep(10)
    return ""


def clip_frac(y):
    return float(np.mean(np.abs(y) >= CLIP_TH)) if y.size else 0.0


def decode_original(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-f", "f32le",
                        "-acodec", "pcm_f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32)


def main():
    sets = parse_script()
    audit = list(csv.DictReader(open(AUDIT, encoding="utf-8")))
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    map_rows, meta_rows = [], []
    for spk, setno in SET_OF.items():
        clips = [a for a in audit if a["speaker"] == spk]  # urut timestamp (hasil audit_manual.py)
        refs = sets[setno]
        nums = sorted(refs)
        hyps = []
        for c in clips:
            hyps.append(transcribe(ROOT / c["copy_path"], cache))
        cost = np.array([[wer(refs[n], h) for n in nums] for h in hyps])
        rows, cols = linear_sum_assignment(cost)
        assign = {r: nums[c] for r, c in zip(rows, cols)}
        for i, c in enumerate(clips):
            n = assign[i]
            ts_no = int(c["number"])
            best = cost[i, nums.index(n)]
            others = np.delete(cost[i], nums.index(n))
            second = float(others.min())
            flags = []
            if best > 0.40: flags.append("wer>0.40")
            if second - best < 0.15: flags.append("margin<0.15")
            if n != ts_no: flags.append("beda_timestamp")
            map_rows.append({
                "original_path": c["original_path"], "timestamp_no": ts_no, "match_no": n,
                "wer": round(best, 3), "second_wer": round(second, 3),
                "flag": "|".join(flags), "whisper_hyp": hyps[i], "ref": refs[n],
            })
            y, _ = sf.read(ROOT / c["copy_path"])
            fc_copy = clip_frac(y)
            fc_orig = clip_frac(decode_original(ROOT / c["original_path"]))
            fname = f"{spk}_{n:03d}"
            excluded = (spk, n) in MONEY_EXCLUDE
            meta_rows.append({
                "file": fname, "transcript_ref": refs[n], "speaker": spk, "source": "manual",
                "split": "", "number": n, "original_path": c["original_path"],
                "audio_path": c["copy_path"],  # nama salinan masih urutan timestamp; di-rename setelah mapping disetujui
                "duration_s": c["copy_duration_s"], "rms": c["rms"],
                "frac_clip": round(fc_copy, 5), "frac_clip_orig": round(fc_orig, 5),
                "flag_teknis": "clipping" if fc_copy > CLIP_LIMIT else "",
                "exclude_reason": "uang" if excluded else "",
                "mapping_flag": "|".join(flags),
            })
    for fn, rows_ in ((MAP_CSV, map_rows), (META_OUT, meta_rows)):
        keys = [k for k in rows_[0] if not k.startswith("_")]
        with open(fn, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
            w.writeheader(); w.writerows(rows_)
    print("ok")


if __name__ == "__main__":
    main()
