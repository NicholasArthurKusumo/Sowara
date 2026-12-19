import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from peft import PeftModel
from transformers import WhisperForConditionalGeneration, WhisperProcessor

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stt_utils

ROOT = Path(__file__).resolve().parents[1]
BASE_MODEL = "openai/whisper-small"
ADAPTER_DIR = ROOT / "models" / "lora_r16_k10_seed42"
SR = 16000
GEN_KW = dict(language="id", task="transcribe", num_beams=1, do_sample=False,
              use_cache=True, max_new_tokens=128)
MIN_DURATION_S = 0.5
MIN_RMS = 0.005
MAX_DURATION_S = 30.0

TEST_CSV = ROOT / "data" / "splits" / "test.csv"
COLAB_CSV = ROOT / "evaluation" / "wer_results" / "STT-Tahap4" / "final_lora_r16_k10_seed42_test.csv"


def load_audio(path):
    y, sr = sf.read(str(path), dtype="float32", always_2d=False)
    if y.ndim > 1:
        y = y.mean(axis=1)
    if sr != SR:
        import librosa
        y = librosa.resample(y, orig_sr=sr, target_sr=SR)
    return y


class SowaraSTT:
    prompt = ""
    prompt_ids = None

    def __init__(self, base=BASE_MODEL, adapter=ADAPTER_DIR, prompt=None):
        self.processor = WhisperProcessor.from_pretrained(base)
        self.prompt = (prompt or "").strip()
        self.prompt_ids = None
        if self.prompt:
            self.prompt_ids = torch.as_tensor(self.processor.get_prompt_ids(self.prompt))
        model = WhisperForConditionalGeneration.from_pretrained(base, dtype=torch.float32)
        model.generation_config.forced_decoder_ids = None
        model = PeftModel.from_pretrained(model, str(adapter))
        self.model = model.merge_and_unload().eval()

    def transcribe(self, path):
        y = load_audio(path)
        durasi = len(y) / SR
        hasil = {"text": "", "durasi_s": round(durasi, 2), "waktu_s": 0.0, "ditolak": None}
        if durasi < MIN_DURATION_S:
            hasil["ditolak"] = "terlalu_pendek"
        elif durasi > MAX_DURATION_S:
            hasil["ditolak"] = "terlalu_panjang"
        elif float(np.sqrt(np.mean(np.square(y)))) < MIN_RMS:
            hasil["ditolak"] = "senyap"
        if hasil["ditolak"]:
            return hasil
        mulai = time.perf_counter()
        feats = self.processor.feature_extractor(y, sampling_rate=SR, return_tensors="pt").input_features
        kw = dict(GEN_KW)
        if self.prompt_ids is not None:
            kw["prompt_ids"] = self.prompt_ids
        with torch.inference_mode():
            ids = self.model.generate(input_features=feats, **kw)
        teks = self.processor.batch_decode(ids, skip_special_tokens=True)[0].strip()
        if self.prompt and teks.startswith(self.prompt):
            teks = teks[len(self.prompt):].strip()
        hasil["text"] = teks
        hasil["waktu_s"] = round(time.perf_counter() - mulai, 2)
        return hasil


def check(stt):
    colab = {r["file"]: r["hipotesis"] for r in stt_utils.read_csv(COLAB_CSV)}
    refs, hyps, waktu, beda = [], [], [], 0
    for r in stt_utils.read_csv(TEST_CSV):
        out = stt.transcribe(ROOT / r["audio_path"])
        refs.append(r["transcript_ref"])
        hyps.append(out["text"])
        waktu.append(out["waktu_s"])
        if out["text"] != colab[r["file"]]:
            beda += 1
            print(f"BEDA {r['file']}\n  colab : {colab[r['file']]}\n  laptop: {out['text']}")
    m = stt_utils.corpus_metrics(refs, hyps)
    print(f"Klip beda dari Colab: {beda}/{len(refs)}")
    print(f"WER strict {m['wer_strict']:.1%} | ejaan {m['wer_ejaan']:.1%} (Colab: 17.4% | 16.3%)")
    print(f"Waktu per klip: median {np.median(waktu):.2f} s, terlama {max(waktu):.2f} s")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("audio", nargs="*", help="file audio yang ditranskripsi")
    p.add_argument("--check", action="store_true", help="cocokkan dengan hasil Colab di klip test")
    p.add_argument("--base", default=BASE_MODEL, help="nama/folder model dasar")
    p.add_argument("--adapter", default=ADAPTER_DIR, help="folder adapter LoRA")
    args = p.parse_args()
    if not args.audio and not args.check:
        p.error("beri minimal satu file audio, atau pakai --check")
    mulai = time.perf_counter()
    stt = SowaraSTT(args.base, args.adapter)
    print(f"Model dimuat dalam {time.perf_counter() - mulai:.1f} s", file=sys.stderr)
    for path in args.audio:
        print(json.dumps({"file": path, **stt.transcribe(path)}, ensure_ascii=False))
    if args.check:
        check(stt)


if __name__ == "__main__":
    main()
