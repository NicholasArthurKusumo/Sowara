#!/usr/bin/env python3
"""Score extraction output (prompt v1) against gold labels.

Gold  : CSV with columns file|file_id, kategori|category, text, status,
        transaksi_json (and optionally split). Works for both
        data/manual/gold_manual.csv and data/syntethic/manifest.csv.
Preds : .jsonl  -> one object per line: {"file": ..., "pred": {...} or "<json string>"}
        .csv    -> columns file|file_id, pred_json
        The prediction is the raw model output {"status":..., "transaksi":[...]}.
        Markdown fences and text around the JSON are tolerated.

Synthetic val (labels from Arthur's generator, satuan is partly guessed):
  python evaluate_extraction.py --gold ../data/syntethic/manifest.csv \
      --split-file ../data/splits/synth_split.csv --split val --skip-satuan \
      --lenient-batal-target --pred preds_synth_val.jsonl

Example:
  python evaluate_extraction.py --gold "../data/manual/gold_manual.csv" \
      --pred preds_manual.jsonl --split test --out-json result_test.json \
      --errors-csv errors_test.csv

Metrics (all per gold item; a gold item the model missed counts as wrong):
  barang / jumlah / satuan / jenis / bonus / target accuracy
  item core  = barang + jumlah + jenis all correct
  item full  = every field correct (catatan and harga are ignored)
  sentence core = same number of items and every item core-correct
  sentence full = status correct and every item full-correct, no extra items
Barang is matched fuzzily (threshold 0.8), because the model copies the name as
spoken. For jenis "habis", jumlah 0 and null are treated as equal.
jenis may be null (a sentence without any action word, status perlu_konfirmasi, catatan
"kata aksi tidak disebut"); null, "", "null" and a missing key all count as null.
"""
import argparse
import csv
import json
import re
import sys
from collections import defaultdict

try:
    from rapidfuzz import fuzz

    def _sim(a, b):
        return fuzz.ratio(a, b) / 100.0
except ImportError:  # fall back so the script runs without extra installs
    from difflib import SequenceMatcher

    def _sim(a, b):
        return SequenceMatcher(None, a, b).ratio()

BARANG_THRESHOLD = 0.8
FIELDS = ["barang", "jumlah", "satuan", "jenis", "bonus", "target"]
SATUAN_SYNONYMS = {
    "kilo": "kg", "kilogram": "kg", "saset": "sachet", "kardus": "dus",
    "karton": "dus", "box": "dus", "biji": "buah", "ltr": "liter",
}


# ---------------------------------------------------------------- parsing
def parse_prediction(raw):
    """Return {'status': str, 'transaksi': [dict]} or None if unusable."""
    if isinstance(raw, dict):
        obj = raw
    else:
        if raw is None:
            return None
        text = str(raw).strip()
        text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
        start, end = text.find("{"), text.rfind("}")
        if start < 0 or end <= start:
            return None
        try:
            obj = json.loads(text[start:end + 1])
        except json.JSONDecodeError:
            return None
    if not isinstance(obj, dict) or not isinstance(obj.get("transaksi"), list):
        return None
    if not all(isinstance(x, dict) for x in obj["transaksi"]):
        return None
    return {"status": obj.get("status"), "transaksi": obj["transaksi"]}


def norm_name(value):
    if value is None:
        return None
    s = re.sub(r"[-_]", " ", str(value).lower())
    s = re.sub(r"\s+", " ", s).strip()
    return s or None


def norm_satuan(value):
    s = norm_name(value)
    return SATUAN_SYNONYMS.get(s, s)


def norm_jenis(value):
    """jenis as a comparable value: null / "" / "null" / "none" / missing -> None."""
    if value is None:
        return None
    s = str(value).strip().lower()
    return None if s in ("", "null", "none") else s


def to_number(value):
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return "invalid"


# ---------------------------------------------------------------- matching
def name_similarity(g, p):
    g, p = norm_name(g.get("barang")), norm_name(p.get("barang"))
    if g is None and p is None:
        return 1.0
    if g is None or p is None:
        return 0.0
    return _sim(g, p)


def pair_items(gold_items, pred_items):
    """Pair gold with predicted items: best name matches first, then by order.
    Returns (pairs, n_missing, n_extra)."""
    def agree(g, p):  # tie-break when several items have the same name (e.g. 1 dus + 5 bungkus)
        return ((norm_jenis(g.get("jenis")) == norm_jenis(p.get("jenis")))
                + (to_number(g.get("jumlah")) == to_number(p.get("jumlah")))
                + (norm_satuan(g.get("satuan")) == norm_satuan(p.get("satuan"))))

    cands = sorted(
        ((name_similarity(g, p), agree(g, p), gi, pi)
         for gi, g in enumerate(gold_items) for pi, p in enumerate(pred_items)),
        key=lambda c: (-c[0], -c[1]),
    )
    used_g, used_p, pairs = set(), set(), []
    for sim, _agree, gi, pi in cands:
        if sim >= BARANG_THRESHOLD and gi not in used_g and pi not in used_p:
            used_g.add(gi)
            used_p.add(pi)
            pairs.append((gold_items[gi], pred_items[pi]))
    rest_g = [g for i, g in enumerate(gold_items) if i not in used_g]
    rest_p = [p for i, p in enumerate(pred_items) if i not in used_p]
    for g, p in zip(rest_g, rest_p):
        pairs.append((g, p))
    return pairs, max(0, len(rest_g) - len(rest_p)), max(0, len(rest_p) - len(rest_g))


def score_pair(g, p, skip_satuan=False, lenient_batal=False):
    jenis_g = norm_jenis(g.get("jenis"))
    gj, pj = to_number(g.get("jumlah")), to_number(p.get("jumlah"))
    if jenis_g == "habis" and gj in (None, 0.0) and pj in (None, 0.0):
        jumlah_ok = True
    elif gj is None or pj is None or gj == "invalid" or pj == "invalid":
        jumlah_ok = gj is None and pj is None
    else:
        jumlah_ok = abs(gj - pj) < 1e-6

    tg, tp = norm_name(g.get("target")), norm_name(p.get("target"))
    if lenient_batal and jenis_g == "batal":
        target_ok = True  # synthetic gold uses another convention for batal targets
    elif tg and tp and "terakhir" not in (tg, tp):
        target_ok = _sim(tg, tp) >= BARANG_THRESHOLD  # target is an item name: fuzzy like barang
    else:
        target_ok = tg == tp

    return {
        "barang": name_similarity(g, p) >= BARANG_THRESHOLD,
        "jumlah": jumlah_ok,
        "satuan": True if skip_satuan else norm_satuan(g.get("satuan")) == norm_satuan(p.get("satuan")),
        "jenis": jenis_g == norm_jenis(p.get("jenis")),
        "bonus": (to_number(g.get("bonus")) or 0) == (to_number(p.get("bonus")) or 0),
        "target": target_ok,
    }


# ---------------------------------------------------------------- aggregation
class Stats:
    def __init__(self):
        self.sentences = 0
        self.invalid = 0
        self.missing_pred = 0
        self.status_ok = 0
        self.sentence_core = 0
        self.sentence_full = 0
        self.gold_items = 0
        self.extra_items = 0
        self.item_core = 0
        self.item_full = 0
        self.field_ok = defaultdict(int)

    def as_dict(self):
        def pct(a, b):
            return round(100.0 * a / b, 1) if b else None
        d = {
            "sentences": self.sentences,
            "invalid_json": self.invalid,
            "missing_prediction": self.missing_pred,
            "gold_items": self.gold_items,
            "extra_items": self.extra_items,
            "status_acc": pct(self.status_ok, self.sentences),
            "sentence_core_exact": pct(self.sentence_core, self.sentences),
            "sentence_full_exact": pct(self.sentence_full, self.sentences),
            "item_core_acc": pct(self.item_core, self.gold_items),
            "item_full_acc": pct(self.item_full, self.gold_items),
        }
        for f in FIELDS:
            d[f + "_acc"] = pct(self.field_ok[f], self.gold_items)
        return d


def evaluate(gold, preds, skip_satuan=False, lenient_batal=False):
    """gold: list of dicts (file, kategori, text, status, items).
    preds: dict file -> raw prediction. Returns (summary, errors)."""
    overall, by_cat, errors = Stats(), defaultdict(Stats), []
    for row in gold:
        stats_list = [overall, by_cat[row["kategori"]]]
        raw = preds.get(row["file"])
        pred = parse_prediction(raw) if row["file"] in preds else None
        pred_items = pred["transaksi"] if pred else []
        pairs, n_missing, n_extra = pair_items(row["items"], pred_items)

        failed, core_all, full_all = [], True, True
        item_results = []
        for g, p in pairs:
            r = score_pair(g, p, skip_satuan, lenient_batal)
            item_results.append(r)
            core = r["barang"] and r["jumlah"] and r["jenis"]
            full = all(r.values())
            core_all &= core
            full_all &= full
            failed += [k for k, v in r.items() if not v]
        if n_missing or n_extra:
            core_all = full_all = False
            failed.append(f"item_count(missing={n_missing},extra={n_extra})")
        status_ok = bool(pred) and pred["status"] == row["status"]
        if not status_ok:
            failed.append("status")

        for s in stats_list:
            s.sentences += 1
            s.invalid += 1 if (row["file"] in preds and pred is None) else 0
            s.missing_pred += 1 if row["file"] not in preds else 0
            s.status_ok += status_ok
            s.sentence_core += core_all
            s.sentence_full += bool(full_all and status_ok)
            s.gold_items += len(row["items"])
            s.extra_items += n_extra
            for r in item_results:
                s.item_core += r["barang"] and r["jumlah"] and r["jenis"]
                s.item_full += all(r.values())
                for k, v in r.items():
                    s.field_ok[k] += v
        if failed:
            errors.append({
                "file": row["file"], "kategori": row["kategori"], "text": row["text"],
                "failed": ";".join(failed) if pred else "invalid_or_missing_prediction",
                "status_gold": row["status"],
                "status_pred": pred["status"] if pred else "",
                "gold_json": json.dumps(row["items"], ensure_ascii=False),
                "pred_json": json.dumps(pred_items, ensure_ascii=False) if pred else str(raw or ""),
            })
    summary = {"overall": overall.as_dict(),
               "per_category": {k: v.as_dict() for k, v in sorted(by_cat.items())}}
    return summary, errors


# ---------------------------------------------------------------- I/O
def load_gold(path, splits=None, split_file=None):
    """split_file: CSV with audio_path + split, overrides the gold file's own
    split column (needed for the synthetic manifest, whose split column is
    always 'train'; the real split is in data/splits/synth_split.csv)."""
    override = {}
    if split_file:
        with open(split_file, encoding="utf-8-sig", newline="") as fh:
            override = {r["audio_path"]: r["split"] for r in csv.DictReader(fh)}
    rows = []
    with open(path, encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            split = override.get(r.get("audio_path"), r.get("split")) if override else r.get("split")
            if splits and split not in splits:
                continue
            rows.append({
                "file": r.get("file") or r.get("file_id"),
                "kategori": r.get("kategori") or r.get("category") or "-",
                "text": r.get("text", ""),
                "status": r.get("status", "ok"),
                "items": json.loads(r.get("transaksi_json") or "[]"),
            })
    # the synthetic manifest repeats each sentence as 2 clips; keep the first only
    seen, unique = set(), []
    for r in rows:
        if r["text"] in seen and "_synth_" in r["file"]:
            continue
        seen.add(r["text"])
        unique.append(r)
    return unique


def load_preds(path):
    preds = {}
    if path.endswith(".jsonl"):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    o = json.loads(line)
                    preds[o.get("file") or o.get("file_id")] = o.get("pred", o.get("pred_json"))
    else:
        with open(path, encoding="utf-8-sig", newline="") as fh:
            for r in csv.DictReader(fh):
                preds[r.get("file") or r.get("file_id")] = r.get("pred_json")
    return preds


def print_report(summary):
    cols = [("n", "sentences"), ("status", "status_acc"), ("sent.core", "sentence_core_exact"),
            ("sent.full", "sentence_full_exact"), ("item.core", "item_core_acc"),
            ("barang", "barang_acc"), ("jumlah", "jumlah_acc"), ("satuan", "satuan_acc"),
            ("jenis", "jenis_acc"), ("bonus", "bonus_acc"), ("target", "target_acc")]
    print(f"{'kategori':<24}" + "".join(f"{c[0]:>10}" for c in cols))
    rows = [("OVERALL", summary["overall"])] + list(summary["per_category"].items())
    for name, d in rows:
        cells = "".join(f"{('-' if d[k] is None else d[k]):>10}" for _, k in cols)
        print(f"{name:<24}{cells}")
    o = summary["overall"]
    print(f"\ninvalid JSON: {o['invalid_json']}  |  missing predictions: {o['missing_prediction']}"
          f"  |  extra items: {o['extra_items']}")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--gold", required=True)
    ap.add_argument("--pred", required=True)
    ap.add_argument("--split", default="", help="comma list, e.g. test or val,test (default: all rows)")
    ap.add_argument("--split-file", help="e.g. ../data/splits/synth_split.csv, to pick val rows of the synthetic manifest")
    ap.add_argument("--skip-satuan", action="store_true",
                    help="ignore satuan (the synthetic gold fills in units that were never spoken)")
    ap.add_argument("--lenient-batal-target", action="store_true",
                    help="ignore the target field for jenis batal (the synthetic gold labels it differently)")
    ap.add_argument("--only-predicted", action="store_true",
                    help="score only sentences that have a prediction (for a --sample run)")
    ap.add_argument("--out-json")
    ap.add_argument("--errors-csv")
    a = ap.parse_args(argv)

    splits = {s.strip() for s in a.split.split(",") if s.strip()} or None
    gold = load_gold(a.gold, splits, a.split_file)
    if not gold:
        sys.exit("No gold rows after filtering. Check --gold and --split.")
    preds = load_preds(a.pred)
    if a.only_predicted:
        gold = [g for g in gold if g["file"] in preds]
        if not gold:
            sys.exit("No gold row has a prediction. Check --pred.")
    summary, errors = evaluate(gold, preds, a.skip_satuan, a.lenient_batal_target)
    print_report(summary)
    if a.out_json:
        with open(a.out_json, "w", encoding="utf-8") as fh:
            json.dump(summary, fh, ensure_ascii=False, indent=2)
    if a.errors_csv:
        fields = ["file", "kategori", "text", "failed", "status_gold", "status_pred", "gold_json", "pred_json"]
        with open(a.errors_csv, "w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=fields)
            w.writeheader()
            w.writerows(errors)
        print(f"errors written: {len(errors)} sentences -> {a.errors_csv}")


if __name__ == "__main__":
    main()
