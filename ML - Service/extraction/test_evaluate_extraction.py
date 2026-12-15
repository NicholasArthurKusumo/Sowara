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
