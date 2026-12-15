"""Tahap 4: test stt_utils, rescore_ortografi, pack_for_colab, dan validasi statis notebook.

Tanpa jaringan, tanpa torch, tanpa menjalankan model.
"""
import ast
import csv
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import pack_for_colab  # noqa: E402
import rescore_ortografi  # noqa: E402
import stt_utils  # noqa: E402

SPLITS = ROOT / "data" / "splits"
NOTEBOOK = ROOT / "notebooks" / "stt_finetune_lora.ipynb"
KEY_PREFIX = "gsk" + "_"  # ditulis terpisah agar git grep kunci tetap bersih


def write_csv(path, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


@pytest.fixture
def splits_copy(tmp_path):
    for n in ("train.csv", "val.csv", "test.csv", "test_lock.json"):
        shutil.copy(SPLITS / n, tmp_path / n)
    return tmp_path


def _verify(d):
    stt_utils.verify_test_lock(d / "test.csv", d / "test_lock.json", train_csv=d / "train.csv", val_csv=d / "val.csv")


# ---------------------------------------------------------------- verify_test_lock
def test_lock_asli_lolos(splits_copy):
    _verify(splits_copy)


def test_lock_gagal_bila_baris_test_berubah(splits_copy):
    rows = stt_utils.read_csv(splits_copy / "test.csv")
    rows[3]["file"] = "arthur_001"
    write_csv(splits_copy / "test.csv", rows)
    with pytest.raises(stt_utils.TestLockError):
        _verify(splits_copy)


@pytest.mark.parametrize("target", ["train.csv", "val.csv"])
def test_lock_gagal_bila_test_bocor_ke_train_val(splits_copy, target):
    test_row = stt_utils.read_csv(splits_copy / "test.csv")[0]
    rows = stt_utils.read_csv(splits_copy / target)
    rows.append({**rows[0], "audio_path": test_row["audio_path"], "text": test_row["transcript_ref"]})
    write_csv(splits_copy / target, rows)
    with pytest.raises(stt_utils.TestLockError):
        _verify(splits_copy)


# ---------------------------------------------------------------- resolve_audio_path
def test_resolve_sintetis():
    row = {"audio_path": "dataset_sowara_v4/audio/train_synth_00007.wav", "source": "synth", "speaker": ""}
    p = stt_utils.resolve_audio_path(row, "/content/data/synth", "/content/data/manual")
    assert p.as_posix() == "/content/data/synth/audio/train_synth_00007.wav"


def test_resolve_manual():
    row = {"audio_path": "data/manual_16k_numbered/juan/juan_004.wav", "source": "manual", "speaker": "juan"}
    p = stt_utils.resolve_audio_path(row, "/content/data/synth", "/content/data/manual")
    assert p.as_posix() == "/content/data/manual/juan/juan_004.wav"


def test_resolve_menolak_path_asing():
    with pytest.raises(ValueError):
        stt_utils.resolve_audio_path({"audio_path": "lain/x.wav", "speaker": ""}, "/a", "/b")


# ---------------------------------------------------------------- build_train_samples
@pytest.fixture(scope="module")
def train_rows():
    return stt_utils.read_csv(SPLITS / "train.csv")


@pytest.mark.parametrize("k", [0, 1, 10])
def test_build_train_samples_jumlah(train_rows, k):
    samples, counts = stt_utils.build_train_samples(train_rows, k, seed=42)
    assert counts == {"manual": 34 * k, "synth": 5366}
    assert len(samples) == 34 * k + 5366
    assert sum(s["source"] == "manual" for s in samples) == 34 * k


def test_build_train_samples_deterministik(train_rows):
    a, _ = stt_utils.build_train_samples(train_rows, 10, seed=42)
    b, _ = stt_utils.build_train_samples(list(reversed(train_rows)), 10, seed=42)
    c, _ = stt_utils.build_train_samples(train_rows, 10, seed=7)
    key = [s["audio_path"] for s in a]
    assert key == [s["audio_path"] for s in b]
    assert key != [s["audio_path"] for s in c]


def test_build_train_samples_label_utuh(train_rows):
    samples, _ = stt_utils.build_train_samples(train_rows, 3, seed=42)
    by_path = {r["audio_path"]: r["text"] for r in train_rows}
    assert all(s["text"] == by_path[s["audio_path"]] for s in samples)


def test_build_train_samples_k_negatif(train_rows):
    with pytest.raises(ValueError):
        stt_utils.build_train_samples(train_rows, -1, seed=42)


# ---------------------------------------------------------------- metrik
def test_corpus_metrics_toy():
    m = stt_utils.corpus_metrics(["sarimi laku tiga bungkus"], ["pesari mie laku 3 bungkus"])
    assert m["wer_strict"] == pytest.approx(0.5)
    assert m["jumlah_edit_strict"] == 2 and m["jumlah_kata_ref"] == 4


def test_corpus_metrics_gabungan_beda_dari_rata2():
    refs = ["sarimi laku tiga bungkus", "aqua dua botol laku sekarang juga ya bu"]
    hyps = ["pesari mie laku 3 bungkus", "aqua dua botol laku sekarang juga ya bu"]
    m = stt_utils.corpus_metrics(refs, hyps)
    assert m["wer_strict"] == pytest.approx(2 / 12)
    assert m["wer_rata2_klip_strict"] == pytest.approx(0.25)


def test_corpus_metrics_tiga_level():
    m = stt_utils.corpus_metrics(["beras lima kilo ga jadi"], ["beras 5 kg gak jadi"])
    assert m["wer_strict"] == pytest.approx(2 / 5)
    assert m["wer_ejaan"] == pytest.approx(1 / 5)
    assert m["wer_ortografi"] == 0


def test_brand_accuracy():
    catalog = [{"merek": [{"nama": "Pepsodent"}, {"nama": "Aqua"}]}]
    b = stt_utils.brand_accuracy(["Pepsodent abis, Aqua dua", "Mi Sedap dua laku"],
                                 ["pepsoden abis aqua 2", "mi sedap 2 laku"], catalog)
    assert (b["brand_hit"], b["brand_total"]) == (2, 3)


def test_brand_accuracy_cocok_dengan_baseline_groq():
    rows = stt_utils.read_csv(ROOT / "data" / "baseline" / "groq_whisper-large-v3_test.csv")
    b = stt_utils.brand_accuracy([r["transcript_ref"] for r in rows], [r["hipotesis"] for r in rows],
                                 ROOT / "data" / "catalog.json")
    assert (b["brand_hit"], b["brand_total"]) == (9, 15)


def test_breakdown():
    rows = [{"speaker": "a", "transcript_ref": "aqua dua", "hipotesis": "aqua dua"},
            {"speaker": "a", "transcript_ref": "aqua tiga", "hipotesis": "aku tiga"},
            {"speaker": "b", "transcript_ref": "gaga laku lima", "hipotesis": "gagal aku lima"}]
    b = stt_utils.breakdown(rows, "speaker")
    assert set(b) == {"a", "b"}
    assert b["a"]["wer_strict"] == pytest.approx(1 / 4)
    assert b["b"]["n_klip"] == 1


# ---------------------------------------------------------------- guard evaluasi test
def test_guard_menolak_tag_ganda(tmp_path):
    log = tmp_path / "results" / "test_eval_log.json"
    stt_utils.test_eval_guard(log, "baseline_small", checkpoint="openai/whisper-small")
    with pytest.raises(stt_utils.TestEvalTagError):
        stt_utils.test_eval_guard(log, "baseline_small", checkpoint="x")
    stt_utils.test_eval_guard(log, "final_run1", checkpoint="ckpt/1")
    stt_utils.test_eval_guard(log, "baseline_small", checkpoint="y", force=True)
    entries = json.loads(log.read_text(encoding="utf-8"))
    assert [e["tag"] for e in entries] == ["baseline_small", "final_run1", "baseline_small"]
    assert entries[-1]["force"] is True
    assert all({"tag", "waktu", "checkpoint"} <= set(e) for e in entries)


# ---------------------------------------------------------------- rescore ortografi
def test_rescore_cocok_dengan_summary_lama(tmp_path):
    out = tmp_path / "groq_ortografi_summary.json"
    res = rescore_ortografi.main(out_path=out)
    old = json.loads((ROOT / "data" / "baseline" / "groq_summary.json").read_text(encoding="utf-8"))
    for model, v in res["models"].items():
        g = old["models"][model]["gabungan"]
        assert v["wer_strict"] == pytest.approx(g["wer_gabungan_strict"], abs=1e-12)
        assert v["wer_ejaan"] == pytest.approx(g["wer_gabungan_ejaan"], abs=1e-12)
        assert v["wer_ortografi"] <= v["wer_ejaan"]
    assert json.loads(out.read_text(encoding="utf-8")) == res


# ---------------------------------------------------------------- pack_for_colab
def test_pack_for_colab(tmp_path):
    out = tmp_path / "colab_bundle"
    pack_for_colab.pack(out)
    files = sorted(p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file())
    expected = {"MANIFEST.txt", "code/common_wer.py", "code/ortografi.py", "code/stt_utils.py",
                "splits/train.csv", "splits/val.csv", "splits/test.csv", "splits/test_lock.json",
                "reference/catalog.json", "reference/groq_summary.json", "reference/groq_ortografi_summary.json",
                "reference/groq_whisper-large-v3_test.csv", "reference/groq_whisper-large-v3-turbo_test.csv"}
    assert set(files) == expected
    manifest = {}
    for line in (out / "MANIFEST.txt").read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            h, rel = line.split("  ", 1)
            manifest[rel] = h
    assert set(manifest) == expected - {"MANIFEST.txt"}
    for rel, h in manifest.items():
        assert hashlib.sha256((out / rel).read_bytes()).hexdigest() == h
        assert (out / rel).read_bytes() == pack_for_colab.SOURCES[rel].read_bytes()
    assert not [f for f in files if re.search(r"\.(wav|mp3|mp4|m4a|aac|flac|ogg|zip)$", f)]
    for f in files:
        assert KEY_PREFIX not in (out / f).read_text(encoding="utf-8"), f


# ---------------------------------------------------------------- notebook (validasi statis)
def _cells():
    nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
    return nb, nb["cells"]


def _code(cell):
    src = "".join(cell["source"])
    return "\n".join(l for l in src.splitlines() if not l.lstrip().startswith(("!", "%")))


def _sel(cell):
    m = re.match(r"# \[SEL (\d+[a-z]?)\]", "".join(cell["source"]))
    return m.group(1) if m else None


def test_notebook_struktur_json():
    nb, cells = _cells()
    assert nb["nbformat"] == 4 and "metadata" in nb
    for c in cells:
        assert c["cell_type"] in ("markdown", "code")
        assert isinstance(c["source"], list)
        if c["cell_type"] == "code":
            assert isinstance(c["outputs"], list)
            assert c["execution_count"] is None or isinstance(c["execution_count"], int)


def test_notebook_kode_lolos_ast():
    _, cells = _cells()
    for c in cells:
        if c["cell_type"] == "code":
            ast.parse(_code(c))
            assert _sel(c), "tiap sel kode harus diawali penanda '# [SEL n]'"


def test_notebook_tanpa_kredensial_dan_path_laptop():
    text = NOTEBOOK.read_text(encoding="utf-8")
    assert KEY_PREFIX not in text
    assert "GROQ_API_KEY" not in text
    assert not re.search(r"[A-Za-z]:\\\\", text)  # path Windows (D:\...) di JSON ter-escape
    assert "DATA25" not in text


def test_notebook_test_csv_hanya_di_sel_yang_diizinkan():
    _, cells = _cells()
    where = {"test.csv": set(), "test_df": set(), "TEST_CSV": set(), "run_test_eval(": set()}
    for c in cells:
        if c["cell_type"] != "code":
            continue
        src = "".join(c["source"])
        for k in where:
            if k in src:
                where[k].add(_sel(c))
    assert where["test.csv"] <= {"0", "5"}       # 0 = definisi path; 5 = baseline (termasuk nama file hasil *_test.csv)
    assert where["test_df"] == {"5"}             # data test hanya dimuat di dalam run_test_eval (sel baseline)
    assert where["TEST_CSV"] <= {"0", "3", "5"}  # 3 = cek sha256 kunci saja (tanpa membaca label)
    assert where["run_test_eval("] <= {"5", "10", "11"}


def test_notebook_pemilihan_checkpoint_tanpa_test():
    _, cells = _cells()
    sel9 = [c for c in cells if c["cell_type"] == "code" and _sel(c) == "9"]
    assert sel9
    code_only = "\n".join(l.split("#", 1)[0] for l in "".join(sel9[0]["source"]).splitlines())
    assert "val_synth" in code_only and "test" not in code_only.lower()
