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
    t = _satu("kopi tiga sachet ga jadi")
    assert (t["barang"], t["jumlah"], t["satuan"], t["jenis"], t["target"]) == (
        "kopi", 3, "sachet", "batal", "kopi")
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


def test_tanpa_kata_aksi_jenis_null_dan_perlu_konfirmasi():
    """Arthur, 18 Des: kalimat tanpa kata aksi tidak boleh ditebak terjual."""
    hasil = ekstrak("gula tiga kilo")
    assert hasil["status"] == "perlu_konfirmasi"
    assert len(hasil["transaksi"]) == 1
    t = hasil["transaksi"][0]
    assert (t["barang"], t["jumlah"], t["satuan"], t["jenis"], t["catatan"]) == (
        "gula", 3, "kg", None, "kata aksi tidak disebut")


def test_tanpa_kata_aksi_dua_barang_satu_jumlah():
    hasil = ekstrak("teh pucuk dan aqua tiga dus")
    assert hasil["status"] == "perlu_konfirmasi"
    assert [(x["barang"], x["jumlah"], x["jenis"]) for x in hasil["transaksi"]] == [
        ("teh pucuk", 3, None), ("aqua", 3, None)]
    assert all("kata aksi tidak disebut" in x["catatan"] for x in hasil["transaksi"])


def test_beli_gratis_dan_ganti_jadi_bukan_tanpa_kata_aksi():
    assert _satu("beli tiga kopi gratis satu")["jenis"] == "terjual"
    assert _satu("yang tiga tadi ganti jadi lima")["jenis"] == "ubah_jumlah"
    assert _satu("garam abis")["jenis"] == "habis"


def test_jenis_null_hanya_untuk_kalimat_tanpa_kata_aksi():
    for k in ["laku dua gula", "masuk tiga dus aqua", "sania abis", "kopi tiga sachet ga jadi",
              "stok aqua jadi lima dus", "beli tiga gratis satu kopi"]:
        assert all(x["jenis"] is not None for x in ekstrak(k)["transaksi"]), k


@pytest.mark.parametrize("kalimat,jumlah", [
    ("laku gula sepra empat kilo", 0.25),        # keluaran Whisper nyata (tes mic Arthur, 19 Des)
    ("laku gula seper empat kilo", 0.25),
    ("laku gula seperang empat kilo", 0.25),
    ("laku gula seper-empat kilo", 0.25),
    ("laku gula sepap kilo", 0.25),
    ("laku gula sepra pat kilo", 0.25),
    ("laku gula seprapat kilo", 0.25),
    ("laku telur stengah kilo", 0.5),
    ("laku telur setngah kilo", 0.5),
    ("laku dua stengah kilo telur", 2.5),
    ("laku tiga per empat kilo telur", 0.75),
    ("laku gula seprempat kilo", 0.25),           # beda satu huruf (aturan umum)
])
def test_ejaan_pecahan_whisper(kalimat, jumlah):
    t = _satu(kalimat)
    assert (t["jumlah"], t["satuan"]) == (jumlah, "kg")


def test_tanpa_kata_aksi_dan_ejaan_pecahan_dari_mic():
    """Keluaran mic Arthur tanpa kata aksi: pecahan dibaca, jenis tidak ditebak."""
    t = _satu("gula sepra empat kilo")
    assert (t["barang"], t["jumlah"], t["satuan"], t["jenis"]) == ("gula", 0.25, "kg", None)
    t = _satu("Telur stengah kilo")
    assert (t["barang"], t["jumlah"], t["satuan"], t["jenis"]) == ("telur", 0.5, "kg", None)


def test_satuan_tidak_disebut_tetap_null_jumlah_tetap():
    for kalimat, jumlah in [("gula laku seprapat", 0.25), ("kejual telur setengah", 0.5),
                            ("laku gula sepra empat", 0.25), ("masuk kopi bubuk tiga", 3)]:
        t = _satu(kalimat)
        assert (t["jumlah"], t["satuan"]) == (jumlah, None), kalimat


def test_ejaan_tidak_merusak_nama_barang():
    assert _satu("laku dua kilo sepatu")["barang"] == "sepatu"
    assert _satu("laku seper empat kilo sepatu")["jumlah"] == 0.25
    assert ekstrak("laku sepatu empat buah")["transaksi"][0]["barang"] == "sepatu"


def test_nama_barang_salah_dengar_dibiarkan_untuk_backend():
    t = _satu("laku tulur dua kilo")
    assert (t["barang"], t["jumlah"], t["satuan"]) == ("tulur", 2, "kg")
    t = _satu("laku kelur stengah kilo")
    assert (t["barang"], t["jumlah"], t["satuan"]) == ("kelur", 0.5, "kg")


def test_nama_barang_tidak_disebut_perlu_konfirmasi():
    """Kecuali batal dan ubah_jumlah (b) (target "terakhir"), entri tanpa nama tidak boleh ok."""
    for kalimat in ["laku tiga bungkus", "masuk dua dus", "stok jadi lima dus", "tiga kilo"]:
        hasil = ekstrak(kalimat)
        assert hasil["status"] == "perlu_konfirmasi", kalimat
        assert hasil["transaksi"][0]["barang"] is None
        assert "nama barang tidak disebut" in hasil["transaksi"][0]["catatan"]
    for kalimat in ["batalin yang barusan", "yang tadi maksudnya tiga aja"]:
        hasil = ekstrak(kalimat)
        assert hasil["status"] == "ok" and hasil["transaksi"][0]["barang"] is None, kalimat
        assert hasil["transaksi"][0]["target"] == "terakhir"


# ---- kontrak keluaran (lihat kontrak_ekstrak.md) --------------------------------------------
JENIS = {"terjual", "masuk", "habis", "ubah_jumlah", "batal"}
KUNCI_ITEM = {"barang", "jumlah", "satuan", "jenis", "harga", "bonus", "target", "catatan"}
CATATAN = {"", "satu jumlah untuk beberapa barang", "kata aksi tidak disebut", "jumlah tidak disebut",
           "nama barang tidak disebut"}


def cek_kontrak(hasil):
    """Semua aturan di kontrak_ekstrak.md bagian 2 sampai 5 dalam satu fungsi."""
    assert set(hasil) == {"status", "transaksi"}
    assert hasil["status"] in {"ok", "perlu_konfirmasi", "tidak_ada_transaksi"}
    assert (hasil["status"] == "tidak_ada_transaksi") == (hasil["transaksi"] == [])
    for t in hasil["transaksi"]:
        assert set(t) == KUNCI_ITEM
        assert t["barang"] is None or (isinstance(t["barang"], str) and t["barang"] == t["barang"].strip().lower() != "")
        assert t["jumlah"] is None or (isinstance(t["jumlah"], (int, float)) and not isinstance(t["jumlah"], bool))
        assert t["satuan"] is None or isinstance(t["satuan"], str)
        assert t["jenis"] is None or t["jenis"] in JENIS
        assert t["harga"] is None and isinstance(t["bonus"], int) and t["bonus"] >= 0
        assert t["target"] is None or isinstance(t["target"], str)
        assert all(c in CATATAN for c in t["catatan"].split("; "))
        if t["jenis"] is None:
            assert hasil["status"] == "perlu_konfirmasi" and "kata aksi tidak disebut" in t["catatan"]
        if t["jenis"] == "habis":
            assert t["jumlah"] is None
        if t["jenis"] == "batal":
            assert t["target"] is not None
        if t["target"] is not None:
            assert t["jenis"] in ("batal", "ubah_jumlah")
        if t["catatan"]:
            assert hasil["status"] == "perlu_konfirmasi"
    json.dumps(hasil, allow_nan=False)


CONTOH_KONTRAK = [
    "laku dua belas bungkus indomie goreng", "masuk tiga dus aqua dan lima botol sirup marjan", "sania abis",
    "kopi tiga sachet ga jadi", "stok aqua jadi dua belas dus", "yang tiga tadi ganti jadi lima",
    "beli enam kopi gratis dua", "gula tiga kilo", "teh sosro dan teh pucuk empat botol laku",
    "laku seperempat kilo gula pasir", "halo tes tes", "tahu isi laku sepuluh ribu", "batalin yang barusan",
    "laku tiga bungkus", "gula sepra empat kilo", "laku dua gula, eh gula ga jadi deng", "", "   ", ",,,", "😀",
    "laku satu dus dan lima bungkus indomie", "abis A dan B tiga bungkus", "a" * 500,
]


@pytest.mark.parametrize("kalimat", CONTOH_KONTRAK)
def test_kontrak_keluaran(kalimat):
    cek_kontrak(ekstrak(kalimat))


@pytest.mark.parametrize("kalimat,harapan", _contoh_prompt())
def test_kontrak_contoh_prompt(kalimat, harapan):
    cek_kontrak(ekstrak(kalimat))
