import csv
import json
import os
import re
import sys
import time
from pathlib import Path

from groq import Groq

client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

METADATA = Path("data/test_set/metadata.csv")
CATALOG = Path("data/catalog.json")
OUT_CSV = Path("data/test_set/hasil_whisper.csv")

# Prompt TIDAK boleh memuat merek/barang yang ada di kalimat uji (kebocoran jawaban).
# Merek di kalimat uji: Indomie, Mi Sedap, Rojolele, Bimoli, Roma, ABC, Aqua, Kapal Api.
# Kata "abis" dimasukkan agar Whisper terbiasa menulis ejaan "abis" (bukan "habis").
PROMPT_KALIMAT = "Laku Torabika dua renceng, Chitato tiga bungkus masuk, Sampoerna Mild abis."

COMBOS = [
    ("turbo", "whisper-large-v3-turbo", None),
    ("turbo+kalimat", "whisper-large-v3-turbo", PROMPT_KALIMAT),
    ("large-v3", "whisper-large-v3", None),
    ("large-v3+kalimat", "whisper-large-v3", PROMPT_KALIMAT),
]

# Merek yang diucapkan beda dari nama di katalog
EXTRA_BRANDS = ["mi sedap"]

DIGITS = {
    "0": "nol", "1": "satu", "2": "dua", "3": "tiga", "4": "empat", "5": "lima",
    "6": "enam", "7": "tujuh", "8": "delapan", "9": "sembilan", "10": "sepuluh",
    "11": "sebelas", "12": "dua belas", "15": "lima belas", "20": "dua puluh",
}


def normalize(text):
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    words = []
    for w in text.split():
        words.extend(DIGITS.get(w, w).split())
    return " ".join(words)


def edit_distance(ref, hyp):
    prev = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        cur = [i]
        for j, h in enumerate(hyp, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r != h)))
        prev = cur
    return prev[-1]


def load_brands():
    with open(CATALOG, encoding="utf-8") as f:
        catalog = json.load(f)
    brands = {m["nama"].lower() for p in catalog for m in p.get("merek", [])}
    brands |= set(EXTRA_BRANDS)
    return sorted((normalize(b) for b in brands), key=len, reverse=True)


def brands_in(text, brands):
    padded = f" {text} "
    return {b for b in brands if f" {b} " in padded}


def transcribe(filepath, model, prompt=None):
    for attempt in range(3):
        try:
            with open(filepath, "rb") as audio_file:
                kwargs = dict(model=model, file=audio_file, language="id", response_format="text")
                if prompt:
                    kwargs["prompt"] = prompt
                return str(client.audio.transcriptions.create(**kwargs)).strip()
        except Exception as e:
            print(f"  [retry {attempt + 1}] {e}")
            time.sleep(10)
    return ""


if __name__ == "__main__":
    with open(METADATA, encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if r["transcript_ref"].strip()]
    if not rows:
        print("transcript_ref masih kosong semua.")
        sys.exit(1)

    brands = load_brands()
    stats = {name: {"edits": 0, "words": 0, "b_hit": 0, "b_total": 0} for name, _, _ in COMBOS}
    results = []

    for r in rows:
        ref = normalize(r["transcript_ref"])
        ref_brands = brands_in(ref, brands)
        print(f"\n{r['file_id']}  REF: {ref}")
        for name, model, prompt in COMBOS:
            hyp_raw = transcribe(r["audio_path"], model, prompt)
            hyp = normalize(hyp_raw)
            edits = edit_distance(ref.split(), hyp.split())
            hit = len(ref_brands & brands_in(hyp, brands))
            s = stats[name]
            s["edits"] += edits
            s["words"] += len(ref.split())
            s["b_hit"] += hit
            s["b_total"] += len(ref_brands)
            print(f"  {name:<17} {hyp}   (salah {edits} kata)")
            results.append({"file_id": r["file_id"], "combo": name, "ref": ref, "hyp": hyp, "edits": edits})
            time.sleep(3.5)  # hindari rate limit Groq

    print("\n=== RINGKASAN ===")
    print(f"{'kombinasi':<18}{'WER':>8}{'merek benar':>16}")
    for name, s in stats.items():
        wer = 100 * s["edits"] / max(s["words"], 1)
        brand = f"{s['b_hit']}/{s['b_total']}"
        print(f"{name:<18}{wer:>7.1f}%{brand:>16}")

    with open(OUT_CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["file_id", "combo", "ref", "hyp", "edits"])
        w.writeheader()
        w.writerows(results)
    print(f"\nDetail disimpan ke {OUT_CSV}")