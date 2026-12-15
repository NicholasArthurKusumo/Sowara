"""Buat data/colab_bundle/ (kode + split + referensi, TANPA audio) untuk diunggah ke Google Drive.

    $env:PYTHONUTF8="1"; python scripts/pack_for_colab.py
"""
import hashlib
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
OUT = ROOT / "data" / "colab_bundle"

SOURCES = {
    "code/common_wer.py": SCRIPTS / "common_wer.py",
    "code/ortografi.py": SCRIPTS / "ortografi.py",
    "code/stt_utils.py": SCRIPTS / "stt_utils.py",
    "splits/train.csv": ROOT / "data" / "splits" / "train.csv",
    "splits/val.csv": ROOT / "data" / "splits" / "val.csv",
    "splits/test.csv": ROOT / "data" / "splits" / "test.csv",
    "splits/test_lock.json": ROOT / "data" / "splits" / "test_lock.json",
    "reference/catalog.json": ROOT / "data" / "catalog.json",
    "reference/groq_summary.json": ROOT / "data" / "baseline" / "groq_summary.json",
    "reference/groq_ortografi_summary.json": ROOT / "data" / "baseline" / "groq_ortografi_summary.json",
    "reference/groq_whisper-large-v3_test.csv": ROOT / "data" / "baseline" / "groq_whisper-large-v3_test.csv",
    "reference/groq_whisper-large-v3-turbo_test.csv":
        ROOT / "data" / "baseline" / "groq_whisper-large-v3-turbo_test.csv",
}


def pack(out=OUT):
    out = Path(out)
    missing = [str(p) for p in SOURCES.values() if not p.is_file()]
    if missing:
        raise SystemExit(f"file sumber tidak ada (jalankan rescore_ortografi.py dulu?): {missing}")
    if out.exists():
        if out.name != "colab_bundle":  # pengaman: hanya hapus folder bundle sendiri
            raise SystemExit(f"menolak menghapus {out}")
        shutil.rmtree(out)
    lines = ["# sha256  path (relatif terhadap colab_bundle/)"]
    for rel in sorted(SOURCES):
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCES[rel], dst)
        lines.append(f"{hashlib.sha256(dst.read_bytes()).hexdigest()}  {rel}")
    (out / "MANIFEST.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out


if __name__ == "__main__":
    o = pack()
    print((o / "MANIFEST.txt").read_text(encoding="utf-8"))
    print(f"Bundle: {o}")
    sys.exit(0)
