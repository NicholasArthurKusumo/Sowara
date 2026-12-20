#!/usr/bin/env python3
"""Fix the synthetic labels "N setengah kilo" in data/syntethic/manifest.csv.

Arthur's generator wrote "satu setengah kilo" as jumlah 1 + satuan "setengah kg".
Correct label (Arthur, 16 Des): jumlah 1.5 + satuan "kg". So every item whose
satuan is "setengah kg" becomes jumlah + 0.5, satuan "kg".

Only rows of the chosen splits are changed (default: train, as agreed). The input
file is never overwritten; the result goes to --out. The manifest's own split
column is always "train", so the real split is read from synth_split.csv.

  python fix_setengah_kg.py --manifest ../data/syntethic/manifest.csv \\
      --split-file ../data/splits/synth_split.csv --out manifest_fixed.csv
  (add --splits train,val to fix the validation rows too)

Only items whose sentence really contains "N setengah kilo" are changed. An item
labelled "setengah kg" where that was never spoken (e.g. "gula pasir ... abis", a
unit the generator guessed) is left alone and counted in the report.
Safety check: the whole-number part of every changed label must equal the number
spoken right before "setengah kilo", otherwise the script stops.
"""
import argparse
import csv
import json
import re
import sys

UNITS = {"satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6,
         "tujuh": 7, "delapan": 8, "sembilan": 9}


def parse_number(words):
    """Indonesian number words (up to the hundreds) -> int, or None if unclear."""
    total, cur = 0, 0
    for w in words:
        if w in UNITS:
            cur += UNITS[w]
        elif w == "sepuluh":
            cur += 10
        elif w == "sebelas":
            cur += 11
        elif w == "belas":
            cur += 10
        elif w == "puluh":
            cur = (cur or 1) * 10
        elif w == "seratus":
            cur += 100
        elif w == "ratus":
            cur = (cur or 1) * 100
        elif w.isdigit():
            cur += int(w)
        else:
            return None
    return total + cur


def spoken_numbers(text):
    """Numbers spoken right before each 'setengah kilo' in the sentence."""
    out = []
    for m in re.finditer(r"((?:\w+ ){1,4})setengah (?:kilo|kg|kilogram)", text.lower()):
        words = m.group(1).split()
        # take the longest trailing run of number words
        k = len(words)
        while k > 0 and (words[k - 1] in UNITS or words[k - 1] in
                         {"sepuluh", "sebelas", "belas", "puluh", "seratus", "ratus"} or words[k - 1].isdigit()):
            k -= 1
        out.append(parse_number(words[k:]))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--split-file", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--splits", default="train")
    a = ap.parse_args(argv)

    chosen = {s.strip() for s in a.splits.split(",")}
    with open(a.split_file, encoding="utf-8-sig", newline="") as fh:
        split = {r["audio_path"]: r["split"] for r in csv.DictReader(fh)}
    with open(a.manifest, encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        fields = reader.fieldnames
        rows = list(reader)

    changed_rows, changed_items, skipped, unspoken = 0, 0, {}, 0
    for r in rows:
        items = json.loads(r["transaksi_json"])
        todo = [x for x in items if x["satuan"] == "setengah kg"]
        if not todo:
            continue
        sp = split.get(r["audio_path"])
        if sp not in chosen:
            skipped[sp] = skipped.get(sp, 0) + 1
            continue
        nums = spoken_numbers(r["text"])
        touched = False
        for x in todo:
            if not nums:  # "setengah kilo" was never said: the unit is the generator's guess
                unspoken += 1
                continue
            if x["jumlah"] not in nums:
                sys.exit(f"{r['file_id']}: label jumlah {x['jumlah']} does not match the spoken "
                         f"number(s) {nums} in: {r['text']}")
            x["jumlah"] = x["jumlah"] + 0.5
            x["satuan"] = "kg"
            changed_items += 1
            touched = True
        if touched:
            r["transaksi_json"] = json.dumps(items, ensure_ascii=False)
            changed_rows += 1

    with open(a.out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    print(f"changed {changed_items} items in {changed_rows} rows (splits: {', '.join(sorted(chosen))}) -> {a.out}")
    if unspoken:
        print(f"left alone: {unspoken} item(s) labelled 'setengah kg' where it was never spoken (guessed unit)")
    if skipped:
        print("left unchanged (other splits):", {str(k): v for k, v in skipped.items()})


if __name__ == "__main__":
    main()
