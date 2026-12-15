"""Metrik WER ortografi (PENDAMPING, POST-HOC).

Prinsip: hanya menyatukan bentuk tulisan yang BUNYINYA SAMA ("5 kg" dibaca "lima kilo",
"saset" = "sachet", "Ultramilk" = "Ultra Milk"). Salah dengar dan salah merek TIDAK PERNAH
disatukan ("Pepsoden" tetap salah untuk "Pepsodent", "Boka risuet" tetap salah untuk "Pocari Sweat").

Status: daftar ini dibuat SETELAH melihat keluaran Groq pada test (Tahap 3), lalu DIBEKUKAN
sebelum ada hasil fine-tune. Karena itu metrik ini hanya pendamping; metrik utama tetap
WER strict (normalize) dan WER ejaan (normalize_ejaan) dari common_wer.py.
Jangan menambah entri tanpa persetujuan pemilik proyek (ada test penjaga).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import edit_distance, normalize_ejaan  # noqa: E402

# Dibekukan: tepat 3 entri. Nilai berisi spasi memecah satu token menjadi dua.
ALIAS_ORTOGRAFI = {"kg": "kilo", "saset": "sachet", "ultramilk": "ultra milk"}


def normalize_ortografi(text):
    """normalize_ejaan(text) lalu petakan tiap token lewat ALIAS_ORTOGRAFI."""
    out = []
    for w in normalize_ejaan(text).split():
        out.extend(ALIAS_ORTOGRAFI.get(w, w).split())
    return " ".join(out)


def wer_ortografi(ref_text, hyp_text):
    ref = normalize_ortografi(ref_text).split()
    hyp = normalize_ortografi(hyp_text).split()
    return edit_distance(ref, hyp) / max(len(ref), 1)
