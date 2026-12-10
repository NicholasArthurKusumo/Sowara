"""Fungsi murni untuk notebook fine-tune (tanpa torch). Dipakai di laptop (pytest) dan di Colab
(diimpor dari colab_bundle/code/). Jangan menulis ulang logika ini di notebook.
"""
import csv
import hashlib
import json
import random
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path, PurePosixPath

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import edit_distance, normalize, normalize_ejaan  # noqa: E402
from ortografi import normalize_ortografi  # noqa: E402

SYNTH_PREFIX = "dataset_sowara_v4/"
MANUAL_PREFIX = "data/manual_16k_numbered/"
# Disalin dari evaluate_whisper.py / baseline_groq.py (tanpa SDK groq).
EXTRA_BRANDS = ["mi sedap"]
LEVELS = {"strict": normalize, "ejaan": normalize_ejaan, "ortografi": normalize_ortografi}


class TestLockError(RuntimeError):
    """Test set tidak cocok dengan kunci, atau bocor ke train/val."""


class TestEvalTagError(RuntimeError):
    """Tag evaluasi test sudah pernah dipakai."""


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _rows(data):
    """Terima list dict atau pandas DataFrame."""
    return data.to_dict("records") if hasattr(data, "to_dict") else list(data)


# ---------------------------------------------------------------- kunci test
def verify_test_lock(test_csv, lock_json, train_csv=None, val_csv=None):
    """sha256 daftar file test harus sama dengan test_lock.json, dan tidak ada audio/file test
    yang muncul di train.csv atau val.csv. Gagal -> TestLockError."""
    test = read_csv(test_csv)
    lock = json.loads(Path(lock_json).read_text(encoding="utf-8"))
    files = sorted(r["file"] for r in test)
    digest = hashlib.sha256("\n".join(files).encode("utf-8")).hexdigest()
    if len(files) != len(set(files)) or files != lock["files"] or digest != lock["sha256"]:
        raise TestLockError("daftar file test.csv tidak cocok dengan test_lock.json")
    test_paths = {r["audio_path"] for r in test}
    test_stems = set(files)
    for other in (train_csv, val_csv):
        if other is None:
            continue
        for r in read_csv(other):
            if r["audio_path"] in test_paths or PurePosixPath(r["audio_path"]).stem in test_stems:
                raise TestLockError(f"file test muncul di {Path(other).name}: {r['audio_path']}")
    return digest


# ---------------------------------------------------------------- path audio
def resolve_audio_path(row, synth_root, manual_root):
    """audio_path di CSV -> lokasi lokal (Colab).
    Sintetis: dataset_sowara_v4/<sisa>  -> synth_root/<sisa>
    Manual:   data/manual_16k_numbered/<speaker>/<file>.wav -> manual_root/<speaker>/<file>.wav"""
    ap = row["audio_path"]
    if ap.startswith(SYNTH_PREFIX):
        return Path(synth_root) / ap[len(SYNTH_PREFIX):]
    if ap.startswith(MANUAL_PREFIX):
        speaker = row.get("speaker") or PurePosixPath(ap).parent.name
        return Path(manual_root) / speaker / PurePosixPath(ap).name
    raise ValueError(f"audio_path tidak dikenal: {ap}")


# ---------------------------------------------------------------- sampel train
def build_train_samples(train_rows, manual_oversample_k, seed):
    """Manual diulang k kali (k=0: sintetis saja, untuk ablasi). Label tidak diubah.
    Urutan deterministik: diurutkan dulu, lalu diacak dengan seed. Kembalikan (samples, counts)."""
    k = int(manual_oversample_k)
    if k < 0:
        raise ValueError("manual_oversample_k harus >= 0")
    rows = sorted(_rows(train_rows), key=lambda r: (r["source"], r["audio_path"]))
    samples = []
    for r in rows:
        reps = k if r["source"] == "manual" else 1
        samples.extend(dict(r) for _ in range(reps))
    random.Random(seed).shuffle(samples)
    counts = Counter(s["source"] for s in samples)
    return samples, {"manual": counts.get("manual", 0), "synth": counts.get("synth", 0)}


def seeded_subset(rows, n, seed):
    """Subset deterministik (untuk val_synth 200 klip / SMOKE_TEST)."""
    rows = sorted(_rows(rows), key=lambda r: r["audio_path"])
    if n >= len(rows):
        return rows
    return sorted(random.Random(seed).sample(rows, n), key=lambda r: r["audio_path"])


# ---------------------------------------------------------------- metrik
def clip_scores(ref, hyp):
    out = {}
    for name, fn in LEVELS.items():
        r, h = fn(ref).split(), fn(hyp).split()
        e = edit_distance(r, h)
        out[f"edit_{name}"] = e
        out[f"kata_ref_{name}"] = len(r)
        out[f"wer_{name}"] = e / max(len(r), 1)
    return out


def corpus_metrics(refs, hyps):
    """WER gabungan = total edit / total kata ref (metrik utama), untuk strict/ejaan/ortografi,
    ditambah rata-rata WER per klip sebagai pendamping."""
    refs, hyps = list(refs), list(hyps)
    if len(refs) != len(hyps):
        raise ValueError("jumlah ref dan hipotesis berbeda")
    clips = [clip_scores(r, h) for r, h in zip(refs, hyps)]
    n = max(len(clips), 1)
    m = {"n_klip": len(clips), "jumlah_kata_ref": sum(c["kata_ref_strict"] for c in clips)}
    for name in LEVELS:
        edits = sum(c[f"edit_{name}"] for c in clips)
        words = sum(c[f"kata_ref_{name}"] for c in clips)
        m[f"jumlah_edit_{name}"] = edits
        m[f"wer_{name}"] = edits / max(words, 1)
        m[f"wer_rata2_klip_{name}"] = sum(c[f"wer_{name}"] for c in clips) / n
    return m


def load_brands(catalog):
    """catalog: path ke catalog.json atau list hasil json.load."""
    data = catalog if isinstance(catalog, list) else json.loads(Path(catalog).read_text(encoding="utf-8"))
    names = {m["nama"].lower() for p in data for m in p.get("merek", [])} | set(EXTRA_BRANDS)
    return sorted({normalize(b) for b in names}, key=lambda b: (-len(b), b))


def brands_in(text_norm, brands):
    padded = f" {text_norm} "
    return {b for b in brands if f" {b} " in padded}


def brand_accuracy(refs, hyps, catalog):
    brands = load_brands(catalog)
    hit = total = 0
    for r, h in zip(refs, hyps):
        b_ref = brands_in(normalize(r), brands)
        total += len(b_ref)
        hit += len(b_ref & brands_in(normalize(h), brands))
    return {"brand_hit": hit, "brand_total": total, "brand_accuracy": hit / total if total else None}


def breakdown(rows, key, ref_col="transcript_ref", hyp_col="hipotesis"):
    """Metrik gabungan per nilai kolom key (mis. speaker, kategori)."""
    rows = _rows(rows)
    out = {}
    for k in sorted({r[key] for r in rows}):
        sub = [r for r in rows if r[key] == k]
        out[k] = corpus_metrics([r[ref_col] for r in sub], [r[hyp_col] for r in sub])
    return out


# ---------------------------------------------------------------- guard evaluasi test
def test_eval_guard(log_path, tag, checkpoint, force=False, note=""):
    """Catat evaluasi test ke log append-only. Tag yang sudah ada ditolak kecuali force=True."""
    log_path = Path(log_path)
    entries = json.loads(log_path.read_text(encoding="utf-8")) if log_path.exists() else []
    if any(e["tag"] == tag for e in entries) and not force:
        raise TestEvalTagError(f"tag '{tag}' sudah pernah dievaluasi di test. "
                               f"Pakai force=True hanya bila benar-benar disengaja.")
    entries.append({"tag": tag, "waktu": datetime.now().isoformat(timespec="seconds"),
                    "checkpoint": str(checkpoint), "force": bool(force), "catatan": note})
    log_path.parent.mkdir(parents=True, exist_ok=True)
    log_path.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return entries[-1]


test_eval_guard.__test__ = False  # bukan test pytest
