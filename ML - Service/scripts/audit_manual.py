"""Tahap 1: audit rekaman manual + salinan 16 kHz mono.

- File asli TIDAK diubah. Salinan ditulis ke data/manual_16k/<speaker>/<speaker>_NNN.wav
- Hasil audit ditulis ke data/manual_audit.csv
- Urutan file -> nomor: urut waktu pada nama file WhatsApp (tanpa akhiran lebih dulu,
  lalu (1), (2), ...), atau nomor pada "Voice NNN". Pemetaan ini HARUS diverifikasi.
"""
import csv
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "manual_16k"
AUDIT_CSV = ROOT / "data" / "manual_audit.csv"
SPEAKERS = ["Arthur", "Brandon", "Juan"]
EXTS = {".mp4", ".aac", ".m4a", ".wav", ".mp3", ".ogg", ".opus"}
SILENT_RMS = 0.003  # ~ -50 dBFS


def order_key(p: Path):
    m = re.search(r"at (\d+)\.(\d+)\.(\d+)(?: (AM|PM))?(?: \((\d+)\))?$", p.stem)
    if m:
        h, mi, s, ap, dup = m.groups()
        return (0, int(h), int(mi), int(s), int(dup) if dup else 0)
    m = re.search(r"(\d+)$", p.stem)
    return (1, int(m.group(1)) if m else 0, 0, 0, 0)


def probe(path: Path):
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
         "stream=codec_name,sample_rate,channels:format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, check=True)
    j = json.loads(r.stdout)
    st = j["streams"][0]
    return st["codec_name"], int(st["sample_rate"]), int(st["channels"]), float(j["format"]["duration"])


def convert(src: Path, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ac", "1", "-ar", "16000",
         "-c:a", "pcm_s16le", str(dst)], check=True)


def main():
    rows = []
    for spk in SPEAKERS:
        files = sorted([p for p in (RAW / spk).iterdir() if p.suffix.lower() in EXTS], key=order_key)
        for i, src in enumerate(files, 1):
            codec, sr, ch, dur = probe(src)
            dst = OUT / spk.lower() / f"{spk.lower()}_{i:03d}.wav"
            convert(src, dst)  # selalu buat salinan seragam (file asli tak disentuh)
            y, sr2 = sf.read(dst)
            rms = float(np.sqrt(np.mean(np.square(y)))) if len(y) else 0.0
            peak = float(np.max(np.abs(y))) if len(y) else 0.0
            rows.append({
                "file": f"{spk.lower()}_{i:03d}", "speaker": spk.lower(), "number": i,
                "original_path": str(src.relative_to(ROOT)).replace("\\", "/"),
                "copy_path": str(dst.relative_to(ROOT)).replace("\\", "/"),
                "codec": codec, "orig_sr": sr, "orig_channels": ch,
                "orig_duration_s": round(dur, 2), "copy_sr": sr2,
                "copy_duration_s": round(len(y) / sr2, 2),
                "rms": round(rms, 5), "peak": round(peak, 3),
                "silent": rms < SILENT_RMS,
            })
    with open(AUDIT_CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} file -> {AUDIT_CSV}")


if __name__ == "__main__":
    sys.exit(main())
