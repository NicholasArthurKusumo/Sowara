#!/usr/bin/env python3
"""Jalankan ekstrak(teks) pada baris gold dan tulis .jsonl yang bisa dinilai evaluate_extraction.py.

  python run_rules.py --gold ../data/manual/gold_manual.csv --split train,val --out preds_rules_manual.jsonl
  python run_rules.py --gold ../data/syntethic/manifest.csv --split-file ../data/splits/synth_split.csv \
      --split val --out preds_rules_synth_val.jsonl
Tanpa jaringan, tanpa API key. Baris split "test" tidak dibaca kecuali diminta lewat --split.
"""
import argparse
import json
import sys

from ekstrak import ekstrak
from evaluate_extraction import load_gold


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", required=True)
    ap.add_argument("--split", default="")
    ap.add_argument("--split-file")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    splits = {s.strip() for s in a.split.split(",") if s.strip()} or None
    rows = load_gold(a.gold, splits, a.split_file)
    with open(a.out, "w", encoding="utf-8") as fh:
        for r in rows:
            fh.write(json.dumps({"file": r["file"], "text": r["text"], "pred": ekstrak(r["text"])},
                                ensure_ascii=False) + "\n")
    print(f"{len(rows)} kalimat -> {a.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
