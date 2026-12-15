"""Tahap 2: split train/val/test bebas kebocoran.

Hanya membaca CSV dan mengecek keberadaan file audio manual. Tidak ada model, API, atau WER.
Output ke data/splits/ (atau out_dir lain untuk test).

    $env:PYTHONUTF8="1"; python scripts/make_splits.py
"""
import csv
import hashlib
import json
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common_wer import normalize_ejaan  # noqa: E402

SEED = 42
META = ROOT / "data" / "manual" / "metadata_manual.csv"
MANIFEST = ROOT / "data" / "syntethic" / "manifest.csv"
OLD_TEST = ROOT / "data" / "test_set" / "metadata.csv"
OUT_DIR = ROOT / "data" / "splits"

SPEAKERS = ["arthur", "brandon", "juan"]
N_TEST_PER_SPK = 5
N_VAL_PER_SPK = 3
VAL_KATEGORI = ["single", "multi", "pendek"]  # val manual hanya dari kategori ini
EXTRA_TEST_PRIORITY = ["single", "multi"]       # slot test sisa diutamakan ke sini
SYNTH_VAL_FRAC = 0.10
DROP_WARN_FRAC = 0.05
KATEGORI_BY_NO = {**{n: "single" for n in range(1, 8)}, **{n: "multi" for n in range(8, 12)},
                  12: "pendek", 13: "pendek", 14: "koreksi", 15: "batal", 16: "bonus",
                  17: "ubah_jumlah", 18: "stok_habis", 19: "lain", 20: "lain"}
KATEGORI = ["single", "multi", "pendek", "koreksi", "batal", "bonus", "ubah_jumlah", "stok_habis", "lain"]
NO_TEST_MARK = "tidak boleh jadi test"


# ---------------------------------------------------------------- utilitas
def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_csv(path, rows, fields):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def tokens(text):
    return normalize_ejaan(text).split()


# ---------------------------------------------------------------- kebocoran
def _contains(big, small):
    n = len(small)
    return n > 0 and any(big[i:i + n] == small for i in range(len(big) - n + 1))


def leak_direction(s_tok, p_tok):
    """Arah kebocoran sintetis S terhadap protected P (per token utuh), atau None."""
    if s_tok == p_tok:
        return "identik"
    if _contains(s_tok, p_tok):
        return "S memuat P"
    if _contains(p_tok, s_tok):
        return "P memuat S"
    return None


def is_leak(a, b):
    """True jika token a dan b identik atau salah satu sub-urutan kontigu dari yang lain."""
    return leak_direction(list(a), list(b)) is not None


def protected_forms(protected):
    """protected: list dict {file, split, ref, skrip(optional)} -> list (file, split, bentuk, tokens)."""
    out = []
    for p in protected:
        if p["split"] == "old_test":
            out.append((p["file"], p["split"], "old_test", tokens(p["ref"])))
            continue
        out.append((p["file"], p["split"], "ref", tokens(p["ref"])))
        out.append((p["file"], p["split"], "skrip", tokens(p["skrip"])))
    return out


def find_leaks(texts, protected):
    """Kembalikan {text: [file protected...]} untuk text yang bocor terhadap salah satu bentuk."""
    forms = protected_forms(protected)
    hits = {}
    for t in texts:
        tt = tokens(t)
        files = sorted({f for f, _, _, pt in forms if is_leak(tt, pt)})
        if files:
            hits[t] = files
    return hits


# ---------------------------------------------------------------- manual
def load_manual():
    rows = sorted(read_csv(META), key=lambda r: r["file"])
    for r in rows:
        r["kategori"] = KATEGORI_BY_NO[int(r["number"])]
    return rows


def _test_eligible(r):
    return not r["exclude_reason"] and not r["flag_teknis"] and NO_TEST_MARK not in r.get("catatan", "")


def _assign_test_categories(rng):
    """Kategori test per speaker: 5 kategori berbeda per speaker, 9 kategori tercakup,
    slot sisa diutamakan single & multi (maks 1 per speaker karena kategori harus berbeda)."""
    # single & multi untuk setiap speaker (6 slot); 9 slot sisa dari 7 kategori lain
    others = [k for k in KATEGORI if k not in EXTRA_TEST_PRIORITY]
    n_other_slots = len(SPEAKERS) * N_TEST_PER_SPK - len(SPEAKERS) * len(EXTRA_TEST_PRIORITY)
    extra = rng.sample(others, n_other_slots - len(others))  # kategori lain yang muncul 2x
    pool = others + extra
    per = N_TEST_PER_SPK - len(EXTRA_TEST_PRIORITY)
    for _ in range(10000):
        rng.shuffle(pool)
        chunks = [pool[i * per:(i + 1) * per] for i in range(len(SPEAKERS))]
        if all(len(set(c)) == per for c in chunks):
            return {spk: EXTRA_TEST_PRIORITY + sorted(c, key=KATEGORI.index)
                    for spk, c in zip(SPEAKERS, chunks)}
    raise RuntimeError("gagal membagi kategori test")


def pick_manual_split(rows, seed=SEED):
    """Isi split + alasan_seleksi untuk tiap baris manual (list dict, diurutkan per file)."""
    rng = random.Random(seed)
    rows = sorted(rows, key=lambda r: r["file"])
    for r in rows:
        r["split"], r["alasan_seleksi"] = "", ""
        if r["exclude_reason"]:
            r["split"], r["alasan_seleksi"] = "excluded", f"exclude_reason={r['exclude_reason']}"

    # --- test
    cats = _assign_test_categories(rng)
    covered = set()
    for spk in SPEAKERS:
        for k in cats[spk]:
            cand = [r for r in rows if r["speaker"] == spk and r["kategori"] == k
                    and not r["split"] and _test_eligible(r)]
            if not cand:
                raise RuntimeError(f"tidak ada kandidat test {spk}/{k}")
            r = rng.choice(cand)
            r["split"] = "test"
            r["alasan_seleksi"] = (f"cakupan kategori {k}" if k not in covered
                                   else f"isi slot seeded ({k})")
            covered.add(k)

    # --- val: 3 per speaker, hanya single/multi/pendek, prioritas kategori yang belum ada di val
    val_count = Counter()
    for spk in SPEAKERS:
        spk_cats = Counter()
        for _ in range(N_VAL_PER_SPK):
            avail = [k for k in VAL_KATEGORI
                     if any(r["speaker"] == spk and r["kategori"] == k and not r["split"] for r in rows)]
            if not avail:
                raise RuntimeError(f"tidak ada kandidat val {spk}")
            order = avail[:]
            rng.shuffle(order)
            k = min(order, key=lambda c: (spk_cats[c], val_count[c]))
            cand = [r for r in rows if r["speaker"] == spk and r["kategori"] == k and not r["split"]]
            r = rng.choice(cand)
            r["split"] = "val"
            r["alasan_seleksi"] = (f"val: kategori {k} belum ada di val speaker ini" if spk_cats[k] == 0
                                   else f"val: isi slot seeded ({k})")
            spk_cats[k] += 1
            val_count[k] += 1

    for r in rows:
        if not r["split"]:
            r["split"], r["alasan_seleksi"] = "train", "sisa (train)"
    return rows


# ---------------------------------------------------------------- sintetis
def load_synth():
    rows = read_csv(MANIFEST)
    gid = {}
    for r in rows:
        if r["text"] not in gid:
            gid[r["text"]] = f"syn_{len(gid):05d}"
        r["group_id"] = gid[r["text"]]
    return rows


def split_synth(rows, leaks, seed=SEED):
    """Tandai dropped_leak, lalu bagi grup tersisa ~90/10 per kategori (per group_id)."""
    rng = random.Random(seed)
    groups = defaultdict(set)
    for r in rows:
        if r["text"] not in leaks:
            groups[r["category"]].add(r["group_id"])
    val_groups = set()
    for cat in sorted(groups):
        g = sorted(groups[cat])
        rng.shuffle(g)
        val_groups.update(g[:round(len(g) * SYNTH_VAL_FRAC)])
    for r in rows:
        if r["text"] in leaks:
            r["split"], r["leak_with"] = "dropped_leak", ";".join(leaks[r["text"]])
        else:
            r["split"] = "val" if r["group_id"] in val_groups else "train"
            r["leak_with"] = ""
    return rows


def leakage_report(synth_texts, protected):
    forms = protected_forms(protected)
    tok = {t: tokens(t) for t in synth_texts}
    out = []
    for f, split, bentuk, pt in forms:
        by_dir = defaultdict(list)
        for t in synth_texts:
            d = leak_direction(tok[t], pt)
            if d:
                by_dir[d].append(t)
        base = {"protected_file": f, "protected_split": split, "bentuk": bentuk,
                "protected_norm": " ".join(pt)}
        if not by_dir:
            out.append({**base, "arah": "tidak ada", "jumlah_synth_terbuang": 0,
                        "contoh_1": "", "contoh_2": "", "contoh_3": ""})
        for d in ("identik", "S memuat P", "P memuat S"):
            if d in by_dir:
                ex = sorted(by_dir[d])[:3] + ["", "", ""]
                out.append({**base, "arah": d, "jumlah_synth_terbuang": len(by_dir[d]),
                            "contoh_1": ex[0], "contoh_2": ex[1], "contoh_3": ex[2]})
    return out


# ---------------------------------------------------------------- main
def main(out_dir=None):
    out = Path(out_dir) if out_dir else OUT_DIR
    out.mkdir(parents=True, exist_ok=True)

    manual = pick_manual_split(load_manual())
    missing = [r["audio_path"] for r in manual if r["split"] != "excluded" and not (ROOT / r["audio_path"]).is_file()]
    if missing:
        raise FileNotFoundError(missing)

    old = read_csv(OLD_TEST)
    protected = [{"file": r["file"], "split": r["split"], "ref": r["transcript_ref"], "skrip": r["transcript_skrip"]}
                 for r in manual if r["split"] in ("test", "val")]
    protected += [{"file": r["file_id"], "split": "old_test", "ref": r["transcript_ref"]} for r in old]
    test_prot = [p for p in protected if p["split"] in ("test", "old_test")]

    # manual train/val tidak boleh bocor terhadap protected (val terhadap test saja)
    for r in manual:
        if r["split"] == "train":
            prot = protected
        elif r["split"] == "val":
            prot = test_prot
        else:
            continue
        hits = find_leaks([r["transcript_ref"], r["transcript_skrip"]], [p for p in prot if p["file"] != r["file"]])
        if hits:
            raise RuntimeError(f"kebocoran manual: {r['file']} {hits}")

    synth = load_synth()
    synth_texts = sorted({r["text"] for r in synth})
    leaks = find_leaks(synth_texts, protected)
    synth = split_synth(synth, leaks)

    # ---- tulis output
    write_csv(out / "manual_split.csv", [
        {"file": r["file"], "speaker": r["speaker"], "kategori": r["kategori"], "split": r["split"],
         "transcript_ref": r["transcript_ref"], "transcript_skrip": r["transcript_skrip"],
         "audio_path": r["audio_path"], "alasan_seleksi": r["alasan_seleksi"]} for r in manual],
        ["file", "speaker", "kategori", "split", "transcript_ref", "transcript_skrip", "audio_path", "alasan_seleksi"])

    write_csv(out / "synth_split.csv", [
        {"audio_path": r["audio_path"], "text": r["text"], "group_id": r["group_id"], "kategori": r["category"],
         "split": r["split"], "leak_with": r["leak_with"]} for r in synth],
        ["audio_path", "text", "group_id", "kategori", "split", "leak_with"])

    fields = ["audio_path", "text", "source", "speaker", "kategori", "group_id", "text_norm", "weight"]
    for split in ("train", "val"):
        rows = [{"audio_path": r["audio_path"], "text": r["transcript_ref"], "source": "manual",
                 "speaker": r["speaker"], "kategori": r["kategori"], "group_id": f"man_{r['file']}",
                 "text_norm": normalize_ejaan(r["transcript_ref"]), "weight": 1}
                for r in manual if r["split"] == split]
        rows += [{"audio_path": r["audio_path"], "text": r["text"], "source": "synth", "speaker": "",
                  "kategori": r["category"], "group_id": r["group_id"], "text_norm": normalize_ejaan(r["text"]),
                  "weight": 1} for r in synth if r["split"] == split]
        write_csv(out / f"{split}.csv", rows, fields)

    test = [r for r in manual if r["split"] == "test"]
    write_csv(out / "test.csv", [
        {"file": r["file"], "speaker": r["speaker"], "kategori": r["kategori"], "transcript_ref": r["transcript_ref"],
         "transcript_skrip": r["transcript_skrip"], "audio_path": r["audio_path"],
         "koreksi_manual": r["koreksi_manual"]} for r in test],
        ["file", "speaker", "kategori", "transcript_ref", "transcript_skrip", "audio_path", "koreksi_manual"])

    files = sorted(r["file"] for r in test)
    lock = {"seed": SEED, "files": files,
            "sha256": hashlib.sha256("\n".join(files).encode("utf-8")).hexdigest(),
            "sha256_definisi": "sha256 dari daftar file test terurut, digabung dengan '\\n' (UTF-8)"}
    (out / "test_lock.json").write_text(json.dumps(lock, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    rep = leakage_report(synth_texts, protected)
    write_csv(out / "leakage_report.csv", rep,
              ["protected_file", "protected_split", "bentuk", "protected_norm", "arah",
               "jumlah_synth_terbuang", "contoh_1", "contoh_2", "contoh_3"])

    # ---- ringkasan
    lines = []
    cat_total = Counter(r["category"] for r in synth if r["augmented"] == "False")
    cat_drop = Counter(r["category"] for r in synth if r["augmented"] == "False" and r["split"] == "dropped_leak")
    lines.append("== MANUAL: split x speaker ==")
    c = Counter((r["split"], r["speaker"]) for r in manual)
    lines.append(f"{'split':<10}" + "".join(f"{s:>9}" for s in SPEAKERS) + f"{'total':>8}")
    for sp in ("train", "val", "test", "excluded"):
        lines.append(f"{sp:<10}" + "".join(f"{c[(sp, s)]:>9}" for s in SPEAKERS)
                     + f"{sum(c[(sp, s)] for s in SPEAKERS):>8}")
    lines.append("\n== MANUAL: split x kategori ==")
    c = Counter((r["split"], r["kategori"]) for r in manual)
    lines.append(f"{'kategori':<13}" + "".join(f"{sp:>10}" for sp in ("train", "val", "test", "excluded")))
    for k in KATEGORI:
        lines.append(f"{k:<13}" + "".join(f"{c[(sp, k)]:>10}" for sp in ("train", "val", "test", "excluded")))
    lines.append("\n== MANUAL TEST: speaker x kategori ==")
    for s in SPEAKERS:
        lines.append(f"{s:<9}" + ", ".join(f"{r['file']}({r['kategori']})" for r in test if r["speaker"] == s))
    lines.append("\n== SINTETIS (kalimat unik; tiap kalimat = 2 klip) ==")
    cs = Counter((r["category"], r["split"]) for r in synth if r["augmented"] == "False")
    lines.append(f"{'kategori':<24}{'sebelum':>9}{'dropped':>9}{'train':>8}{'val':>6}")
    for k in sorted(cat_total):
        lines.append(f"{k:<24}{cat_total[k]:>9}{cs[(k, 'dropped_leak')]:>9}{cs[(k, 'train')]:>8}{cs[(k, 'val')]:>6}")
    tot = Counter(r["split"] for r in synth)
    lines.append(f"{'TOTAL kalimat':<24}{sum(cat_total.values()):>9}{sum(cat_drop.values()):>9}"
                 f"{tot['train'] // 2:>8}{tot['val'] // 2:>6}")
    lines.append(f"TOTAL klip: sebelum {len(synth)}, train {tot['train']}, val {tot['val']}, "
                 f"dropped_leak {tot['dropped_leak']}")
    warns = [f"WARNING: kategori sintetis {k} kehilangan {cat_drop[k]}/{cat_total[k]} "
             f"({cat_drop[k] / cat_total[k]:.1%}) kalimat karena kebocoran"
             for k in sorted(cat_total) if cat_drop[k] / cat_total[k] > DROP_WARN_FRAC]
    lines += [""] + warns if warns else []
    lines.append("\n== TRAIN/VAL GABUNGAN (klip) ==")
    for sp in ("train", "val"):
        nm = sum(r["split"] == sp for r in manual)
        lines.append(f"{sp}: manual {nm}, synth {tot[sp]}, total {nm + tot[sp]}")
    summary = "\n".join(lines) + "\n"
    (out / "split_summary.txt").write_text(summary, encoding="utf-8")
    return summary


if __name__ == "__main__":
    print(main())
