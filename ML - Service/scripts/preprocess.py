import csv
from pathlib import Path
from pydub import AudioSegment
from tqdm import tqdm

RAW_DIR = Path("data/raw")
OUT_DIR = Path("data/test_set")
METADATA_PATH = OUT_DIR / "metadata.csv"

TARGET_SAMPLE_RATE = 16000
TARGET_CHANNELS = 1  # mono

def preprocess_manual_audio():
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Ambil semua file audio di data/raw
    audio_files = sorted(
        f for f in RAW_DIR.iterdir()
        if f.suffix.lower() in {".wav", ".mp3", ".m4a", ".ogg", ".mp4"}
    )

    if not audio_files:
        print("Tidak ada file audio di data/raw/")
        return

    rows = []
    for idx, src_path in enumerate(tqdm(audio_files, desc="Preprocessing"), start=1):
        # Nama seragam sesuai kontrak Sowara: {split}_{source}_{id:04d}.wav
        file_id = f"test_manual_{idx:04d}"
        dst_path = OUT_DIR / f"{file_id}.wav"

        # Load, ubah ke mono + 16 kHz, simpan sebagai WAV
        audio = AudioSegment.from_file(src_path)
        audio = audio.set_channels(TARGET_CHANNELS).set_frame_rate(TARGET_SAMPLE_RATE)
        audio.export(dst_path, format="wav")

        duration_s = round(len(audio) / 1000.0, 2)
        rows.append({
            "file_id": file_id,
            "original_file": src_path.name,
            "audio_path": dst_path.as_posix(),
            "source": "manual",
            "split": "test",
            "duration_s": duration_s,
            "transcript_ref": "",  # diisi manual setelah ini
            "recorded_by": "arthur",
        })

    with open(METADATA_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nSelesai! {len(rows)} file disimpan ke {OUT_DIR}/")
    print(f"Silakan isi kolom 'transcript_ref' di {METADATA_PATH}")

if __name__ == "__main__":
    preprocess_manual_audio()