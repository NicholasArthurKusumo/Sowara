"""Fungsi bersama untuk semua perhitungan WER.

normalize, DIGITS, dan edit_distance disalin PERSIS dari evaluate_whisper.py
(evaluate_whisper.py membuat client Groq saat di-import, jadi tidak di-import langsung).
Jangan ubah logikanya; kalau evaluate_whisper.py berubah, sinkronkan di sini.
"""
import re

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


def wer(ref_text, hyp_text):
    """WER satu pasangan kalimat (setelah normalize), nilai 0..n."""
    ref = normalize(ref_text).split()
    hyp = normalize(hyp_text).split()
    return edit_distance(ref, hyp) / max(len(ref), 1)


# --- WER ejaan (laporan berdampingan dengan WER strict; normalize di atas TIDAK diubah) ---
# Kamus alias FINAL (persetujuan pemilik proyek). Dilarang menambah entri tanpa persetujuan.
# Merek tidak boleh masuk kamus.
ALIAS_EJAAN = {"habis": "abis", "gak": "ga", "nggak": "ga", "deng": "deh"}


def normalize_ejaan(text):
    """normalize() lalu terapkan alias ejaan per kata."""
    return " ".join(ALIAS_EJAAN.get(w, w) for w in normalize(text).split())


def wer_ejaan(ref_text, hyp_text):
    ref = normalize_ejaan(ref_text).split()
    hyp = normalize_ejaan(hyp_text).split()
    return edit_distance(ref, hyp) / max(len(ref), 1)
