"""Hitung ulang metrik gabungan strict/ejaan/ortografi dari hipotesis Groq yang sudah tersimpan
(Tahap 3). TANPA panggilan API. Angka strict & ejaan harus identik dengan groq_summary.json.

    $env:PYTHONUTF8="1"; python scripts/rescore_ortografi.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import stt_utils  # noqa: E402
from ortografi import ALIAS_ORTOGRAFI  # noqa: E402

BASE = ROOT / "data" / "baseline"
MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"]
OUT = BASE / "groq_ortografi_summary.json"
CATALOG = ROOT / "data" / "catalog.json"


def main(out_path=OUT):
    old = json.loads((BASE / "groq_summary.json").read_text(encoding="utf-8"))
    res = {"catatan": "Rescore dari hipotesis tersimpan (tanpa API). WER ortografi = pendamping post-hoc.",
           "alias_ortografi": ALIAS_ORTOGRAFI, "models": {}}
    for model in MODELS:
        rows = stt_utils.read_csv(BASE / f"groq_{model}_test.csv")
        refs, hyps = [r["transcript_ref"] for r in rows], [r["hipotesis"] for r in rows]
        m = stt_utils.corpus_metrics(refs, hyps)
        m.update(stt_utils.brand_accuracy(refs, hyps, CATALOG))
        g = old["models"][model]["gabungan"]
        for mine, theirs in (("wer_strict", "wer_gabungan_strict"), ("wer_ejaan", "wer_gabungan_ejaan")):
            if abs(m[mine] - g[theirs]) > 1e-12:
                raise SystemExit(f"BERHENTI: {model} {mine}={m[mine]} != groq_summary {theirs}={g[theirs]}")
        if (m["brand_hit"], m["brand_total"]) != (g["brand_hit"], g["brand_total"]):
            raise SystemExit(f"BERHENTI: akurasi merek {model} tidak cocok dengan groq_summary")
        res["models"][model] = m
    Path(out_path).write_text(json.dumps(res, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return res


if __name__ == "__main__":
    r = main()
    print(f"{'model':<24}{'strict':>9}{'ejaan':>9}{'ortografi':>11}{'merek':>8}")
    for model, m in r["models"].items():
        print(f"{model:<24}{100 * m['wer_strict']:8.1f}%{100 * m['wer_ejaan']:8.1f}%"
              f"{100 * m['wer_ortografi']:10.1f}%{m['brand_hit']:>5}/{m['brand_total']}")
    print(f"Tersimpan: {OUT}")
