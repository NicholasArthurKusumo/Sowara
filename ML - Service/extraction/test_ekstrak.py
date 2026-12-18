"""Tes untuk ekstrak.py. Jalankan: pytest test_ekstrak.py

1. Semua contoh di prompt_v1.txt (kalimat -> JSON) harus menghasilkan hal yang sama
   (kolom catatan diabaikan). Itu spesifikasi perilaku yang disepakati.
2. Aturan pecahan dan "koma" dari Arthur (18 Des).
3. Kasus kecil per aturan, supaya kalau ada yang rusak langsung kelihatan yang mana.
Tes ini tidak membaca baris test manual maupun edge_cases.csv.
"""
import json
import os
import re

import pytest

from ekstrak import baca_angka, beri_label, ekstrak, muat_katalog, tokenisasi

HERE = os.path.dirname(os.path.abspath(__file__))


def _contoh_prompt():
    teks = open(os.path.join(HERE, "prompt_v1.txt"), encoding="utf-8").read()
    teks = teks.split("### CONTOH")[1].split("### FORMAT")[0]
    out = []
    for kal, js in re.findall(r"Kalimat: (.*)\n(\{.*\})", teks):
        out.append((kal, json.loads(js)))
    return out


def _tanpa_catatan(d):
    return {"status": d["status"],
            "transaksi": [{k: v for k, v in t.items() if k != "catatan"} for t in d["transaksi"]]}


@pytest.mark.parametrize("kalimat,harapan", _contoh_prompt())
def test_contoh_prompt(kalimat, harapan):
    assert _tanpa_catatan(ekstrak(kalimat)) == _tanpa_catatan(harapan)


def _satu(kalimat):
    hasil = ekstrak(kalimat)
    assert len(hasil["transaksi"]) == 1, hasil
    return hasil["transaksi"][0]


def _angka(kata):
    toks = beri_label(tokenisasi(kata), {})
    return baca_angka(toks, 0)


@pytest.mark.parametrize("kata,nilai", [
    ("lima", 5), ("sepuluh", 10), ("sebelas", 11), ("dua belas", 12), ("dua puluh", 20),
    ("dua puluh lima", 25), ("seratus", 100), ("seratus dua puluh", 120), ("dua ratus lima", 205),
    ("24", 24), ("1.5", 1.5),
    ("setengah", 0.5), ("seperempat", 0.25), ("seprapat", 0.25), ("tiga perempat", 0.75),
    ("satu setengah", 1.5), ("dua puluh empat setengah", 24.5), ("dua seperempat", 2.25),
    ("satu koma lima", 1.5), ("dua koma dua lima", 2.25), ("sepuluh koma lima", 10.5),
])
def test_angka(kata, nilai):
    hasil = _angka(kata)
    assert hasil is not None and hasil[0] == nilai and hasil[1] == len(tokenisasi(kata))


@pytest.mark.parametrize("kalimat,jumlah,satuan", [
    ("laku seperempat kilo gula pasir", 0.25, "kg"),
    ("kejual seprapat kilo tepung terigu", 0.25, "kg"),
    ("masuk tiga perempat kilo kopi bubuk", 0.75, "kg"),
    ("laku setengah kilo kopi bubuk", 0.5, "kg"),
    ("keluar satu setengah kilo telur", 1.5, "kg"),
    ("keluar dua puluh setengah kilo beras", 20.5, "kg"),
    ("laku satu koma lima kilo beras", 1.5, "kg"),
    ("masuk dua koma lima liter minyak goreng", 2.5, "liter"),
    ("nambah setengah liter minyak goreng", 0.5, "liter"),
    ("laku satu kilo setengah telur", 1.5, "kg"),
    ("laku sekilo setengah gula", 1.5, "kg"),
    ("masuk dua liter setengah minyak goreng", 2.5, "liter"),
])
def test_pecahan_dan_koma(kalimat, jumlah, satuan):
    t = _satu(kalimat)
    assert (t["jumlah"], t["satuan"]) == (jumlah, satuan)


def test_setengah_kilo_kedua_adalah_jumlah_lain():
    hasil = ekstrak("masuk dua kilo gula setengah kilo kopi")
    assert [(x["barang"], x["jumlah"]) for x in hasil["transaksi"]] == [("gula", 2), ("kopi", 0.5)]


def test_satuan_disamakan_dan_kotak_tetap():
    assert _satu("laku dua kilogram gula")["satuan"] == "kg"
    assert _satu("laku dua kardus aqua")["satuan"] == "dus"
    assert _satu("laku dua kotak teh")["satuan"] == "kotak"
    assert _satu("laku sebungkus sasa")["satuan"] == "bungkus"
    assert _satu("laku dua teh botol")["satuan"] is None


def test_satu_barang_dua_satuan_jadi_dua_entri():
    hasil = ekstrak("laku satu dus dan lima bungkus indomie")
    assert [(t["barang"], t["jumlah"], t["satuan"]) for t in hasil["transaksi"]] == [
        ("indomie", 1, "dus"), ("indomie", 5, "bungkus")]
    assert hasil["status"] == "ok"


def test_abis_dengan_dan_tanpa_jumlah():
    assert _satu("garam abis")["jenis"] == "habis"
    assert _satu("garam abis")["jumlah"] is None
    t = _satu("gula tiga kilo abis")
    assert (t["jenis"], t["jumlah"]) == ("terjual", 3)


def test_nominal_tidak_jadi_jumlah_atau_harga():
    t = _satu("laku mie sedaap tiga harga empat ribuan")
    assert (t["jumlah"], t["harga"]) == (3, None)
    hasil = ekstrak("tahu isi laku sepuluh ribu")
    assert hasil["status"] == "perlu_konfirmasi" and hasil["transaksi"][0]["jumlah"] is None


def test_batal_bernama_dan_tanpa_nama():
    t = _satu("pantene lima sachet ga jadi")
    assert (t["barang"], t["jumlah"], t["satuan"], t["jenis"], t["target"]) == (
        "pantene", 5, "sachet", "batal", "pantene")
    t = _satu("batal transaksi terakhir")
    assert (t["barang"], t["jenis"], t["target"]) == (None, "batal", "terakhir")


def test_batal_dalam_kalimat_dibuang():
    hasil = ekstrak("laku dua gula, eh gula ga jadi deng")
    assert hasil == {"status": "tidak_ada_transaksi", "transaksi": []}


def test_koreksi_dalam_kalimat_mengganti_jumlah_dan_nama():
    t = _satu("masuk tiga dus aqua, maksudnya empat dus")
    assert (t["jumlah"], t["satuan"], t["jenis"]) == (4, "dus", "masuk")
    t = _satu("laku kopi hitam satu gelas, eh bukan, es teh satu gelas")
    assert (t["barang"], t["jumlah"]) == ("es teh", 1)


def test_dua_barang_satu_jumlah_perlu_konfirmasi():
    hasil = ekstrak("teh sosro dan teh pucuk empat botol laku")
    assert hasil["status"] == "perlu_konfirmasi"
    assert [(t["jumlah"], t["satuan"]) for t in hasil["transaksi"]] == [(4, "botol"), (4, "botol")]


@pytest.mark.parametrize("kalimat", ["halo tes tes", "makasih", "terima kasih telah menonton", ""])
def test_bukan_transaksi(kalimat):
    assert ekstrak(kalimat) == {"status": "tidak_ada_transaksi", "transaksi": []}


def test_harga_selalu_null_dan_bentuk_kontrak():
    for k in ["laku dua gula", "stok aqua jadi lima dus", "beli tiga gratis satu kopi", "sania abis"]:
        for t in ekstrak(k)["transaksi"]:
            assert set(t) == {"barang", "jumlah", "satuan", "jenis", "harga", "bonus", "target", "catatan"}
            assert t["harga"] is None


def test_tanpa_katalog_tetap_jalan():
    hasil = ekstrak("laku tiga bungkus keripik tempe bu ani", katalog_path="/tidak/ada.json")
    assert hasil["transaksi"][0]["barang"] == "keripik tempe bu ani"


def test_harga_per_satuan_bukan_jumlah():
    hasil = ekstrak("laku dua bungkus kerupuk lima ribu sebungkus")
    assert [(x["jumlah"], x["satuan"]) for x in hasil["transaksi"]] == [(2, "bungkus")]
    hasil = ekstrak("laku tiga kopi harga tiga ribu per bungkus")
    assert [(x["barang"], x["jumlah"], x["satuan"]) for x in hasil["transaksi"]] == [("kopi", 3, None)]


def test_kata_pengisi_tidak_masuk_nama():
    assert _satu("tadi udah laku dua belas botol teh botol")["barang"] == "teh botol"
    t = _satu("catatan terakhir tadi ga jadi")
    assert (t["barang"], t["target"]) == (None, "terakhir")
