import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from evaluate_extraction import evaluate, parse_prediction  # noqa: E402


def item(barang, jumlah, satuan, jenis, bonus=0, target=None):
    return dict(barang=barang, jumlah=jumlah, satuan=satuan, jenis=jenis,
                harga=None, bonus=bonus, target=target, catatan="")


GOLD = [
    {"file": "a", "kategori": "single", "text": "sarimi laku tiga bungkus", "status": "ok",
     "items": [item("sarimi", 3, "bungkus", "terjual")]},
    {"file": "b", "kategori": "multi", "text": "x", "status": "ok",
     "items": [item("telur", 1, "kg", "terjual"), item("minyakita", 2, "liter", "terjual")]},
    {"file": "c", "kategori": "stok_habis", "text": "aqua habis", "status": "ok",
     "items": [item("aqua", None, None, "habis")]},
    {"file": "d", "kategori": "batal", "text": "pantene ga jadi", "status": "tidak_ada_transaksi",
     "items": []},
]


def wrap(items, status="ok"):
    return {"status": status, "transaksi": items}


def perfect():
    return {g["file"]: wrap(g["items"], g["status"]) for g in GOLD}


def test_perfect_predictions_score_100():
    summary, errors = evaluate(GOLD, perfect())
    assert summary["overall"]["sentence_full_exact"] == 100.0
    assert summary["overall"]["item_core_acc"] == 100.0
    assert errors == []


def test_wrong_quantity_and_extra_item_are_caught():
    preds = perfect()
    preds["a"] = wrap([item("sarimi", 4, "bungkus", "terjual")])
    preds["d"] = wrap([item("pantene", 5, "sachet", "terjual")], "ok")
    summary, errors = evaluate(GOLD, preds)
    assert summary["per_category"]["single"]["jumlah_acc"] == 0.0
    assert summary["per_category"]["batal"]["extra_items"] == 1
    assert {e["file"] for e in errors} == {"a", "d"}


def test_habis_zero_equals_null_and_unit_synonyms_and_fuzzy_name():
    preds = perfect()
    preds["c"] = wrap([item("aqua", 0, None, "habis")])
    preds["a"] = wrap([item("sarimi", 3, "bungkus", "terjual")])
    preds["b"] = wrap([item("Telur", 1, "kilo", "terjual"), item("minyak kita", 2, "liter", "terjual")])
    summary, _ = evaluate(GOLD, preds)
    assert summary["overall"]["sentence_full_exact"] == 100.0


def test_missing_item_and_invalid_json_and_missing_prediction():
    preds = perfect()
    preds["b"] = wrap([item("telur", 1, "kg", "terjual")])
    preds["c"] = "bukan json"
    del preds["a"]
    summary, _ = evaluate(GOLD, preds)
    o = summary["overall"]
    assert o["invalid_json"] == 1 and o["missing_prediction"] == 1
    assert o["sentence_core_exact"] == 25.0  # only d is right


def test_parse_prediction_tolerates_fences_and_text():
    raw = 'Ini hasilnya:\n```json\n{"status":"ok","transaksi":[]}\n```'
    assert parse_prediction(raw) == {"status": "ok", "transaksi": []}
    assert parse_prediction("{rusak") is None
    assert parse_prediction(json.dumps({"status": "ok"})) is None


def test_only_predicted_ignores_unrun_sentences(tmp_path, capsys):
    import csv
    gold = tmp_path / "g.csv"
    with open(gold, "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["file", "kategori", "text", "status", "transaksi_json"])
        w.writerow(["a", "single", "sarimi laku tiga bungkus", "ok", json.dumps([item("sarimi", 3, "bungkus", "terjual")])])
        w.writerow(["b", "single", "belum dijalankan", "ok", json.dumps([item("x", 1, None, "terjual")])])
    pred = tmp_path / "p.jsonl"
    pred.write_text(json.dumps({"file": "a", "pred": wrap([item("sarimi", 3, "bungkus", "terjual")])}) + "\n")
    from evaluate_extraction import main
    main(["--gold", str(gold), "--pred", str(pred), "--only-predicted"])
    assert "OVERALL                          1" in capsys.readouterr().out


def test_batal_target_is_an_item_name_compared_fuzzily():
    g = [{"file": "a", "kategori": "batal", "text": "x", "status": "ok",
          "items": [item("pantene", 5, "sachet", "batal", target="pantene")]}]
    ok = {"a": wrap([item("Pantene", 5, "sachet", "batal", target="Pantene")])}
    assert evaluate(g, ok)[0]["overall"]["target_acc"] == 100.0
    wrong = {"a": wrap([item("pantene", 5, "sachet", "batal", target="terakhir")])}
    assert evaluate(g, wrong)[0]["overall"]["target_acc"] == 0.0
    assert evaluate(g, wrong, lenient_batal=True)[0]["overall"]["target_acc"] == 100.0


def test_same_item_with_two_units_is_paired_in_any_order():
    g = [{"file": "a", "kategori": "satuan", "text": "x", "status": "ok",
          "items": [item("aqua", 1, "dus", "terjual"), item("aqua", 3, "botol", "terjual")]}]
    swapped = {"a": wrap([item("aqua", 3, "botol", "terjual"), item("aqua", 1, "dus", "terjual")])}
    assert evaluate(g, swapped)[0]["overall"]["sentence_full_exact"] == 100.0
    merged = {"a": wrap([item("aqua", 1, "dus", "terjual")])}
    assert evaluate(g, merged)[0]["overall"]["sentence_full_exact"] == 0.0


def test_jenis_null_dinilai_benar_kalau_sama_null():
    gold = [{"file": "a", "kategori": "tanpa_kata_aksi", "text": "sabun cuci dua bungkus", "status": "perlu_konfirmasi",
             "items": [item("sabun cuci", 2, "bungkus", None)]}]
    ok = {"a": wrap([item("sabun cuci", 2, "bungkus", None)], "perlu_konfirmasi")}
    summary, errors = evaluate(gold, ok)
    assert summary["overall"]["jenis_acc"] == 100.0 and summary["overall"]["sentence_full_exact"] == 100.0 and not errors
    # "null" sebagai teks atau kunci jenis yang hilang juga dihitung null
    for variant in ("null", "", None):
        it = item("sabun cuci", 2, "bungkus", variant)
        summary, _ = evaluate(gold, {"a": wrap([it], "perlu_konfirmasi")})
        assert summary["overall"]["jenis_acc"] == 100.0, variant
    # menebak terjual salah
    summary, errors = evaluate(gold, {"a": wrap([item("sabun cuci", 2, "bungkus", "terjual")], "perlu_konfirmasi")})
    assert summary["overall"]["jenis_acc"] == 0.0 and errors
