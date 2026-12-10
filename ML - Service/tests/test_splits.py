"""Tahap 2: test split train/val/test (bebas kebocoran, deterministik, label tak berubah).

Jalankan dari folder "ML - Service":
    $env:PYTHONUTF8="1"; python -m pytest tests/test_splits.py -v
"""
import csv
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from common_wer import ALIAS_EJAAN, normalize_ejaan  # noqa: E402
import make_splits  # noqa: E402

KATEGORI = {"single", "multi", "pendek", "koreksi", "batal", "bonus", "ubah_jumlah", "stok_habis", "lain"}
VAL_KATEGORI = {"single", "multi", "pendek"}
SPEAKERS = {"arthur", "brandon", "juan"}
FILES = ["manual_split.csv", "synth_split.csv", "train.csv", "val.csv", "test.csv",
         "test_lock.json", "leakage_report.csv", "split_summary.txt"]


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


@pytest.fixture(scope="session")
def out(tmp_path_factory):
    d = tmp_path_factory.mktemp("splits_a")
    make_splits.main(out_dir=d)
    return d


@pytest.fixture(scope="session")
def tables(out):
    return {n: read_csv(out / n) for n in FILES if n.endswith(".csv")}


@pytest.fixture(scope="session")
def metadata():
    return {r["file"]: r for r in read_csv(ROOT / "data" / "manual" / "metadata_manual.csv")}


@pytest.fixture(scope="session")
def manifest():
    return read_csv(ROOT / "data" / "syntethic" / "manifest.csv")


# ---------- 1. fungsi kebocoran (toy case) ----------
def toks(s):
    return normalize_ejaan(s).split()


@pytest.mark.parametrize("a,b,expected", [
    ("aqua dua botol abis", "aqua dua botol abis", True),          # identik
    ("eh stok aqua abis tadi", "aqua abis", True),                 # S memuat P
    ("aqua abis", "eh stok aqua abis tadi", True),                 # P memuat S
    ("aqua dua abis", "aqua abis", False),                         # non-kontigu
    ("kabis", "abis", False),                                      # token utuh, bukan karakter
    ("aqua kabis dua", "abis dua", False),
    ("Aqua HABIS", "aqua abis", True),                             # lewat normalize_ejaan
])
def test_is_leak_toy(a, b, expected):
    assert make_splits.is_leak(toks(a), toks(b)) is expected
    assert make_splits.is_leak(toks(b), toks(a)) is expected  # simetris


def test_leak_lewat_bentuk_skrip():
    p_ref, p_skrip = "Aduh Aqua habis", "Aqua habis"
    protected = [{"file": "brandon_018", "split": "test", "ref": p_ref, "skrip": p_skrip}]
    # kasus wajib: "aqua abis" harus ditandai bocor lewat bentuk skrip (identik dgn skrip)
    s = "aqua abis"
    assert make_splits.is_leak(toks(s), toks(p_skrip))
    assert "brandon_018" in make_splits.find_leaks([s], protected).get(s, [])
    # kasus yang HANYA tertangkap lewat bentuk skrip: memuat "aqua abis" tapi tidak memuat "aduh aqua abis"
    s2 = "eh stok aqua abis tadi"
    assert not make_splits.is_leak(toks(s2), toks(p_ref))
    assert make_splits.is_leak(toks(s2), toks(p_skrip))
    assert "brandon_018" in make_splits.find_leaks([s2], protected).get(s2, [])


# ---------- 2. kamus ejaan final ----------
def test_alias_ejaan_final():
    assert ALIAS_EJAAN == {"habis": "abis", "gak": "ga", "nggak": "ga", "deng": "deh"}


# ---------- 3. manual_split mencakup 60 file ----------
def test_manual_split_lengkap(tables, metadata):
    ms = tables["manual_split.csv"]
    assert len(ms) == 60
    assert Counter(r["file"] for r in ms).most_common(1)[0][1] == 1
    assert {r["file"] for r in ms} == set(metadata)
    assert Counter(r["split"] for r in ms) == {"train": 34, "val": 9, "test": 15, "excluded": 2}
    for r in ms:
        assert (r["split"] == "excluded") == bool(metadata[r["file"]]["exclude_reason"])
        assert r["kategori"] in KATEGORI
        assert r["alasan_seleksi"].strip()


# ---------- 4. test set ----------
def test_test_set(tables, metadata):
    t = tables["test.csv"]
    assert len(t) == 15
    assert Counter(r["speaker"] for r in t) == {s: 5 for s in SPEAKERS}
    assert {r["kategori"] for r in t} == KATEGORI
    for spk in SPEAKERS:
        assert len({r["kategori"] for r in t if r["speaker"] == spk}) == 5
    for r in t:
        m = metadata[r["file"]]
        assert m["source"] == "manual"
        assert not m["exclude_reason"]
        assert r["file"] != "juan_010"
        assert r["transcript_ref"] == m["transcript_ref"]
    assert {r["file"] for r in t} == {r["file"] for r in tables["manual_split.csv"] if r["split"] == "test"}


# ---------- 5. val manual + irisan split ----------
def test_val_dan_irisan(tables):
    ms = tables["manual_split.csv"]
    val = [r for r in ms if r["split"] == "val"]
    assert len(val) == 9
    assert Counter(r["speaker"] for r in val) == {s: 3 for s in SPEAKERS}
    assert {r["kategori"] for r in val} <= VAL_KATEGORI
    tr = {r["audio_path"] for r in tables["train.csv"]}
    va = {r["audio_path"] for r in tables["val.csv"]}
    te = {r["audio_path"] for r in tables["test.csv"]}
    assert not (tr & va) and not (tr & te) and not (va & te)
    assert sum(r["source"] == "manual" for r in tables["train.csv"]) == 34
    assert sum(r["source"] == "manual" for r in tables["val.csv"]) == 9


# ---------- 6. kebocoran, dicek INDEPENDEN ----------
def contig(small, big):
    n = len(small)
    return n > 0 and any(big[i:i + n] == small for i in range(len(big) - n + 1))


def leak_indep(a, b):
    return a == b or contig(a, b) or contig(b, a)


def test_tidak_ada_kebocoran(tables, metadata):
    test_files = {r["file"] for r in tables["test.csv"]}
    val_files = {r["file"] for r in tables["manual_split.csv"] if r["split"] == "val"}
    old = [r["transcript_ref"] for r in read_csv(ROOT / "data" / "test_set" / "metadata.csv")]

    def forms(files):
        out = []
        for f in files:
            out += [toks(metadata[f]["transcript_ref"]), toks(metadata[f]["transcript_skrip"])]
        return out

    prot_test = forms(test_files) + [toks(o) for o in old]
    prot_val = forms(val_files)
    train_texts = {r["text"] for r in tables["train.csv"]}
    val_texts = {r["text"] for r in tables["val.csv"]}
    # ikutkan transcript_skrip klip manual train/val juga
    for split_name, bucket in (("train", train_texts), ("val", val_texts)):
        bucket |= {metadata[r["file"]]["transcript_skrip"] for r in tables["manual_split.csv"]
                   if r["split"] == split_name}
    bad = []
    for t in train_texts:
        tt = toks(t)
        if any(leak_indep(tt, p) for p in prot_test + prot_val):
            bad.append(("train", t))
    for t in val_texts:
        tt = toks(t)
        if any(leak_indep(tt, p) for p in prot_test):
            bad.append(("val", t))
    assert not bad, bad[:10]


# ---------- 7. integritas grup sintetis ----------
def test_integritas_grup(tables):
    ss = tables["synth_split.csv"]
    by_g = defaultdict(list)
    for r in ss:
        by_g[r["group_id"]].append(r)
    assert len(by_g) == 2988
    for g, rows in by_g.items():
        assert len(rows) == 2, g
        assert len({r["split"] for r in rows}) == 1, g
        assert len({r["text"] for r in rows}) == 1, g
    # group_id di train/val.csv juga tidak lintas split
    gtr = {r["group_id"] for r in tables["train.csv"] if r["source"] == "synth"}
    gva = {r["group_id"] for r in tables["val.csv"] if r["source"] == "synth"}
    assert not (gtr & gva)


# ---------- 8. label tak berubah ----------
def test_label_tak_berubah(tables, metadata, manifest):
    man_text = {r["audio_path"]: r["text"] for r in manifest}
    meta_by_path = {m["audio_path"]: m for m in metadata.values()}
    for name in ("train.csv", "val.csv"):
        for r in tables[name]:
            if r["source"] == "synth":
                assert r["text"] == man_text[r["audio_path"]]
                assert r["speaker"] == ""
            else:
                assert r["source"] == "manual"
                assert r["text"] == meta_by_path[r["audio_path"]]["transcript_ref"]
            assert r["text_norm"] == normalize_ejaan(r["text"])
            assert r["weight"] == "1"
    for r in tables["synth_split.csv"]:
        assert r["text"] == man_text[r["audio_path"]]


# ---------- 9. determinisme ----------
def test_determinisme(out, tmp_path):
    make_splits.main(out_dir=tmp_path)
    for n in FILES:
        assert sha(out / n) == sha(tmp_path / n), n


def test_output_repo_sama_dengan_pipeline(out):
    repo = ROOT / "data" / "splits"
    if not repo.exists():
        pytest.skip("data/splits belum dibuat")
    for n in FILES:
        assert sha(out / n) == sha(repo / n), n


# ---------- 10. test_lock ----------
def test_test_lock(out, tables):
    lock = json.loads((out / "test_lock.json").read_text(encoding="utf-8"))
    files = sorted(r["file"] for r in tables["test.csv"])
    assert lock["files"] == files
    assert lock["seed"] == 42
    assert lock["sha256"] == hashlib.sha256("\n".join(files).encode("utf-8")).hexdigest()


# ---------- 11. audio manual ada ----------
def test_audio_manual_ada(tables):
    paths = [r["audio_path"] for n in ("train.csv", "val.csv") for r in tables[n] if r["source"] == "manual"]
    paths += [r["audio_path"] for r in tables["test.csv"]]
    assert len(paths) == 58
    missing = [p for p in paths if not (ROOT / p).is_file()]
    assert not missing, missing


# ---------- 12. penghitungan sintetis ----------
def test_hitungan_sintetis(tables):
    ss = tables["synth_split.csv"]
    assert len(ss) == 5976
    c = Counter(r["split"] for r in ss)
    assert set(c) <= {"train", "val", "dropped_leak"}
    assert c["train"] + c["val"] + c["dropped_leak"] == 5976
    assert sum(r["source"] == "synth" for r in tables["train.csv"]) == c["train"]
    assert sum(r["source"] == "synth" for r in tables["val.csv"]) == c["val"]
    for r in ss:
        assert (r["split"] == "dropped_leak") == bool(r["leak_with"])
