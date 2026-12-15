"""Tahap 3: WER referensi-atas Whisper large-v3 / large-v3-turbo (Groq) pada test set terkunci.

BUKAN baseline resmi fine-tune (itu Whisper small pretrained, Tahap 4 di Colab).
- Hanya memakai data/splits/test.csv, diverifikasi terhadap test_lock.json + manual_split.csv.
- Tanpa prompt / daftar merek; language="id", temperature=0.
- Kunci API hanya dari env GROQ_API_KEY; tidak pernah dicetak atau ditulis.

    $env:PYTHONUTF8="1"
    python scripts/baseline_groq.py --models whisper-large-v3 whisper-large-v3-turbo
"""
import argparse
import csv
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import edit_distance, normalize, normalize_ejaan  # noqa: E402

SPLITS_DIR = ROOT / "data" / "splits"
OUT_DIR = ROOT / "data" / "baseline"
CATALOG = ROOT / "data" / "catalog.json"
DEFAULT_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"]
MAX_ATTEMPTS = 5
PAUSE_S = 1.5
KEY_PREFIX = "gsk" + "_"  # ditulis terpisah agar git grep kunci tetap bersih
RETRY_STATUS = {429, 500, 502, 503, 504}
RETRY_CLASSES = {"RateLimitError", "APIConnectionError", "APITimeoutError", "InternalServerError"}
# Disalin dari evaluate_whisper.py (modul itu membuat klien Groq saat di-import, jadi tidak di-import).
EXTRA_BRANDS = ["mi sedap"]
LOCK_COLS = ["file", "speaker", "kategori", "transcript_ref", "transcript_skrip", "audio_path"]


class TestLockError(RuntimeError):
    """test.csv tidak cocok dengan test_lock.json / manual_split.csv."""


class TranscribeError(RuntimeError):
    pass


# ---------------------------------------------------------------- keamanan kunci
def redact(text):
    text = str(text)
    key = os.environ.get("GROQ_API_KEY")
    if key:
        text = text.replace(key, "[REDACTED]")
    return re.sub(KEY_PREFIX + r"[A-Za-z0-9_\-]*", "[REDACTED]", text)


def make_client():
    key = os.environ.get("GROQ_API_KEY")
    if not key:
        raise SystemExit(
            "GROQ_API_KEY kosong. Set di PowerShell (sesi ini saja):\n"
            '  $env:GROQ_API_KEY = "<kunci kamu>"\n'
            "lalu jalankan ulang. Jangan menaruh kunci di file atau argumen CLI.")
    from groq import Groq
    return Groq(api_key=key)


# ---------------------------------------------------------------- test terkunci
def _read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def load_locked_test(splits_dir=SPLITS_DIR):
    splits_dir = Path(splits_dir)
    rows = _read_csv(splits_dir / "test.csv")
    lock = json.loads((splits_dir / "test_lock.json").read_text(encoding="utf-8"))
    files = sorted(r["file"] for r in rows)
    digest = hashlib.sha256("\n".join(files).encode("utf-8")).hexdigest()
    if len(files) != len(set(files)) or files != lock["files"] or digest != lock["sha256"]:
        raise TestLockError("daftar file test.csv tidak cocok dengan test_lock.json")
    locked = {r["file"]: r for r in _read_csv(splits_dir / "manual_split.csv") if r["split"] == "test"}
    for r in rows:
        ref = locked.get(r["file"])
        if ref is None or any(r[c] != ref[c] for c in LOCK_COLS):
            raise TestLockError(f"isi test.csv berbeda dari manual_split.csv untuk {r['file']}")
    missing = [r["audio_path"] for r in rows if not (ROOT / r["audio_path"]).is_file()]
    if missing:
        raise TestLockError(f"audio test tidak ditemukan: {missing}")
    return rows


# ---------------------------------------------------------------- merek
def normalize_brands(names):
    return sorted({normalize(n.lower()) for n in names}, key=lambda b: (-len(b), b))


def load_brands(catalog=CATALOG):
    data = json.loads(Path(catalog).read_text(encoding="utf-8"))
    names = [m["nama"] for p in data for m in p.get("merek", [])] + EXTRA_BRANDS
    return normalize_brands(names)


def brands_in(text_norm, brands):
    padded = f" {text_norm} "
    return {b for b in brands if f" {b} " in padded}


# ---------------------------------------------------------------- metrik
def clip_metrics(ref, hyp, brands):
    rs, hs = normalize(ref).split(), normalize(hyp).split()
    re_, he = normalize_ejaan(ref).split(), normalize_ejaan(hyp).split()
    e_s, e_e = edit_distance(rs, hs), edit_distance(re_, he)
    b_ref = brands_in(" ".join(rs), brands)
    b_hit = b_ref & brands_in(" ".join(hs), brands)
    return {
        "ref_norm": " ".join(rs), "hyp_norm": " ".join(hs),
        "jumlah_edit": e_s, "jumlah_edit_ejaan": e_e,
        "jumlah_kata_ref": len(rs), "jumlah_kata_ref_ejaan": len(re_),
        "wer_strict": e_s / max(len(rs), 1), "wer_ejaan": e_e / max(len(re_), 1),
        "brand_ref": ";".join(sorted(b_ref)), "brand_total": len(b_ref), "brand_hit": len(b_hit),
    }


def aggregate(rows):
    n = max(len(rows), 1)
    words = sum(r["jumlah_kata_ref"] for r in rows)
    words_e = sum(r["jumlah_kata_ref_ejaan"] for r in rows)
    bt = sum(r["brand_total"] for r in rows)
    return {
        "n_klip": len(rows), "jumlah_kata_ref": words,
        "jumlah_edit_strict": sum(r["jumlah_edit"] for r in rows),
        "jumlah_edit_ejaan": sum(r["jumlah_edit_ejaan"] for r in rows),
        "wer_gabungan_strict": sum(r["jumlah_edit"] for r in rows) / max(words, 1),
        "wer_gabungan_ejaan": sum(r["jumlah_edit_ejaan"] for r in rows) / max(words_e, 1),
        "wer_rata2_klip_strict": sum(r["wer_strict"] for r in rows) / n,
        "wer_rata2_klip_ejaan": sum(r["wer_ejaan"] for r in rows) / n,
        "brand_hit": sum(r["brand_hit"] for r in rows), "brand_total": bt,
        "brand_accuracy": sum(r["brand_hit"] for r in rows) / bt if bt else None,
    }


# ---------------------------------------------------------------- API + cache
def _retryable(e):
    return getattr(e, "status_code", None) in RETRY_STATUS or type(e).__name__ in RETRY_CLASSES


def transcribe(client, model, path):
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            with open(path, "rb") as f:
                out = client.audio.transcriptions.create(
                    model=model, file=f, language="id", temperature=0, response_format="text")
            return str(out).strip()
        except Exception as e:  # noqa: BLE001
            msg = f"{type(e).__name__}: {redact(e)}"
            if not _retryable(e):
                raise TranscribeError(f"error tak terduga ({model}, {Path(path).name}): {msg}") from None
            if attempt == MAX_ATTEMPTS:
                raise TranscribeError(f"gagal setelah {MAX_ATTEMPTS} percobaan ({model}, "
                                      f"{Path(path).name}): {msg}") from None
            wait = min(2 ** attempt, 30)
            print(f"  [retry {attempt}/{MAX_ATTEMPTS - 1}] {msg} -> tunggu {wait}s")
            time.sleep(wait)


class Cache:
    """data/baseline/cache_<model>.json berisi {"model": ..., "items": {file: hipotesis}}."""

    def __init__(self, path, model):
        self.path, self.model = Path(path), model
        self.items = {}
        if self.path.exists():
            data = json.loads(self.path.read_text(encoding="utf-8"))
            assert data["model"] == model
            self.items = data["items"]

    def save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({"model": self.model, "items": dict(sorted(self.items.items()))},
                                        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def get_hypothesis(cache, client_factory, model, file, path):
    if file in cache.items:
        return cache.items[file]
    hyp = transcribe(client_factory(), model, path)
    cache.items[file] = hyp
    cache.save()
    time.sleep(PAUSE_S)
    return hyp


# ---------------------------------------------------------------- main
def _fmt(x):
    return "-" if x is None else f"{100 * x:5.1f}%"


def main(argv=None, client_factory=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--models", nargs="+", default=DEFAULT_MODELS)
    ap.add_argument("--splits-dir", default=str(SPLITS_DIR))
    ap.add_argument("--out-dir", default=str(OUT_DIR))
    args = ap.parse_args(argv)

    test = load_locked_test(args.splits_dir)  # SEBELUM panggilan API apa pun
    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    brands = load_brands()

    client_box = []

    def factory():
        if not client_box:
            client_box.append((client_factory or make_client)())
        return client_box[0]

    summary_path = out / "groq_summary.json"
    summary = json.loads(summary_path.read_text(encoding="utf-8")) if summary_path.exists() else {}
    summary.setdefault("catatan", "Referensi-atas Groq (tanpa prompt, language=id, temperature=0) "
                                  "pada data/splits/test.csv; bukan baseline resmi fine-tune.")
    summary.setdefault("models", {})

    for model in args.models:
        cache = Cache(out / f"cache_{model}.json", model)
        rows = []
        for t in test:
            hyp = get_hypothesis(cache, factory, model, t["file"], ROOT / t["audio_path"])
            m = clip_metrics(t["transcript_ref"], hyp, brands)
            rows.append({"file": t["file"], "speaker": t["speaker"], "kategori": t["kategori"], "model": model,
                         "transcript_ref": t["transcript_ref"], "hipotesis": hyp, **m})
        cols = list(rows[0])
        with open(out / f"groq_{model}_test.csv", "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
            w.writeheader()
            w.writerows([{**r, "wer_strict": round(r["wer_strict"], 4), "wer_ejaan": round(r["wer_ejaan"], 4)}
                         for r in rows])

        agg = aggregate(rows)
        per_spk = {s: aggregate([r for r in rows if r["speaker"] == s]) for s in sorted({r["speaker"] for r in rows})}
        per_kat = {k: aggregate([r for r in rows if r["kategori"] == k]) for k in sorted({r["kategori"] for r in rows})}
        worst = sorted(rows, key=lambda r: (-r["wer_ejaan"], r["file"]))[:5]
        summary["models"][model] = {
            "tanggal": datetime.now().isoformat(timespec="seconds"),
            "test_lock_sha256": json.loads((Path(args.splits_dir) / "test_lock.json").read_text(encoding="utf-8"))["sha256"],
            "gabungan": agg, "per_speaker": per_spk, "per_kategori": per_kat,
            "terburuk_ejaan": [{k: r[k] for k in ("file", "wer_ejaan", "transcript_ref", "hipotesis")} for r in worst],
        }

        print(f"\n=== {model} ({agg['n_klip']} klip, {agg['jumlah_kata_ref']} kata ref) ===")
        print(f"WER gabungan  strict {_fmt(agg['wer_gabungan_strict'])}  ejaan {_fmt(agg['wer_gabungan_ejaan'])}")
        print(f"rata2 per klip strict {_fmt(agg['wer_rata2_klip_strict'])}  ejaan {_fmt(agg['wer_rata2_klip_ejaan'])}")
        print(f"brand accuracy {agg['brand_hit']}/{agg['brand_total']} = {_fmt(agg['brand_accuracy'])}")
        for title, d in (("speaker", per_spk), ("kategori", per_kat)):
            print(f"-- per {title} (gabungan strict / ejaan / merek)")
            for k, a in d.items():
                print(f"   {k:<12} {_fmt(a['wer_gabungan_strict'])} / {_fmt(a['wer_gabungan_ejaan'])} / "
                      f"{a['brand_hit']}/{a['brand_total']}")
        print("-- 5 klip WER ejaan tertinggi")
        for r in worst:
            print(f"   {r['file']} ejaan={r['wer_ejaan']:.2f}\n      ref: {r['transcript_ref']}\n      hyp: {r['hipotesis']}")

    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nTersimpan di {out}")
    return summary


if __name__ == "__main__":
    try:
        main()
    except (TranscribeError, TestLockError) as e:
        print(f"BERHENTI: {redact(e)}", file=sys.stderr)
        sys.exit(1)
