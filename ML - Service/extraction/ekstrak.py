#!/usr/bin/env python3
"""ekstrak(teks): ekstraksi transaksi warung berbasis aturan kata (tanpa LLM, jalan offline).

Masukan : satu kalimat hasil speech-to-text, mis. "laku dua belas bungkus indomie goreng".
Keluaran: dict kontrak yang sama dengan prompt_v1.txt:
  {"status": "ok|perlu_konfirmasi|tidak_ada_transaksi",
   "transaksi": [{"barang","jumlah","satuan","jenis","harga","bonus","target","catatan"}]}
`harga` selalu None (harga diambil backend dari pengaturan item).
`jenis` None (null) hanya untuk kalimat tanpa kata aksi ("gula tiga kilo"): jenis tidak ditebak,
status perlu_konfirmasi, catatan "kata aksi tidak disebut" (keputusan Arthur, 18 Des).

Cara pakai:
  from ekstrak import ekstrak
  hasil = ekstrak("laku dua belas bungkus indomie goreng")
  python ekstrak.py "laku dua belas bungkus indomie goreng"      # cetak JSON

Daftar aturan lengkap ada di aturan_kata.md. Alur (8 langkah) dan fungsi yang mengerjakannya:
  1 normalisasi + pecah kata ........ tokenisasi(), normalisasi_ejaan() (ejaan pecahan dari Whisper)
  2 beri label per kata ............. beri_label()  (+ tandai_katalog() untuk nama barang)
  3 tentukan mode kalimat ........... tentukan_mode()   (biasa / batal / ubah_a / ubah_b)
  4 pecah jadi klausa ............... pecah_klausa()
  5 isi tiap klausa ................. parse_klausa()  (angka: baca_angka(), satuan, nama)
  6 koreksi dan pembatalan .......... terapkan_koreksi()
  7 warisan aksi, nama, jumlah ...... warisi_aksi(), bagi_nama(), salin_jumlah()
  8 jenis, status, JSON ............. tentukan_jenis(), buat_item(), ekstrak()
"""
import csv
import functools
import json
import os
import re
import sys
from dataclasses import dataclass, field
from typing import List, Optional

HERE = os.path.dirname(os.path.abspath(__file__))

# =========================================================================
# 1. DAFTAR KATA (semua aturan ada di sini, mudah diubah)
# =========================================================================
DIGIT = {"nol": 0, "satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5,
         "enam": 6, "tujuh": 7, "delapan": 8, "sembilan": 9}

# Satuan yang dikenali. Hanya yang di kanan yang disamakan (bagian 4 aturan_kata.md).
SATUAN = {"bungkus", "sachet", "botol", "buah", "batang", "kaleng", "renceng", "kg",
          "dus", "liter", "tube", "kotak", "butir", "pouch", "strip", "slop", "karung",
          "pcs", "cup", "pak", "gelas", "tabung", "galon", "tray", "lusin", "gram",
          "ons", "ikat", "bal", "lembar", "porsi",
          "kilo", "kilogram", "saset", "kardus", "karton", "box", "biji"}
SATUAN_SAMA = {"kilo": "kg", "kilogram": "kg", "saset": "sachet", "kardus": "dus",
               "karton": "dus", "box": "dus", "biji": "buah"}

# Kata aksi -> jenis. "abis"/"habis" menunggu jumlah (lihat tentukan_jenis).
KATA_AKSI = {"laku": "terjual", "kejual": "terjual", "terjual": "terjual", "keluar": "terjual",
             "dibeli": "terjual", "dijual": "terjual",
             "masuk": "masuk", "nambah": "masuk", "tambah": "masuk", "ditambah": "masuk",
             "datang": "masuk", "dateng": "masuk",
             "abis": "abis", "habis": "abis", "kosong": "habis"}

# Frasa tetap (digabung dulu, sebelum kata tunggal). Kunci = urutan kata.
FRASA = {
    ("ga", "jadi"): ("BATAL", None), ("gak", "jadi"): ("BATAL", None),
    ("nggak", "jadi"): ("BATAL", None), ("ngga", "jadi"): ("BATAL", None),
    ("enggak", "jadi"): ("BATAL", None), ("tidak", "jadi"): ("BATAL", None),
    ("abis", "dibeli"): ("AKSI", "terjual"), ("habis", "dibeli"): ("AKSI", "terjual"),
    ("udah", "dibeli"): ("AKSI", "terjual"),
    ("stok", "masuk"): ("AKSI", "masuk"), ("nambah", "stok"): ("AKSI", "masuk"),
    ("tambah", "stok"): ("AKSI", "masuk"), ("baru", "dateng"): ("AKSI", "masuk"),
    ("baru", "datang"): ("AKSI", "masuk"),
    ("udah", "abis"): ("AKSI", "habis"), ("udah", "habis"): ("AKSI", "habis"),
    ("sudah", "abis"): ("AKSI", "habis"), ("sudah", "habis"): ("AKSI", "habis"),
    ("stok", "habis"): ("AKSI", "habis"), ("stok", "abis"): ("AKSI", "habis"),
    ("stok", "kosong"): ("AKSI", "habis"),
    ("ganti", "jadi"): ("UBAH", None), ("koreksi", "jadi"): ("UBAH", None),
    ("perbaiki", "jadi"): ("UBAH", None), ("stoknya", "jadi"): ("UBAH", None),
    ("ubah", "jadi"): ("UBAH", None),
}

# Kata tunggal -> (label, nilai)
KATA_TANDA = {
    "batal": ("BATAL", None), "batalin": ("BATAL", None), "batalkan": ("BATAL", None),
    "cancel": ("BATAL", None), "hapus": ("BATAL", None), "gajadi": ("BATAL", None),
    "jadi": ("JADI", None),
    "eh": ("KOREKSI", None), "maksudnya": ("KOREKSI", None), "bukan": ("KOREKSI", None),
    "ralat": ("KOREKSI", None), "salah": ("KOREKSI", None),
    "gratis": ("GRATIS", None), "bonus": ("GRATIS", None),
    "dan": ("SEP", None), "sama": ("SEP", None), "terus": ("SEP", None),
    "lalu": ("SEP", None), "sekalian": ("SEP", None), "ama": ("SEP", None),
    "plus": ("SEP", None), "serta": ("SEP", None), ",": ("SEP", None),
    "stok": ("STOK", None), "stoknya": ("STOK", None),
    "harga": ("HARGA", None), "seharga": ("HARGA", None), "rp": ("HARGA", None),
    "ribu": ("RIBU", None), "ribuan": ("RIBU", None), "rb": ("RIBU", None),
    "perak": ("RIBU", None), "rupiah": ("RIBU", None),
    "goceng": ("RIBU", None), "ceban": ("RIBU", None), "seceng": ("RIBU", None),
    "gopek": ("RIBU", None), "cepek": ("RIBU", None), "noban": ("RIBU", None),
}
PENGISI = {"tadi", "barusan", "catet", "catat", "dicatat", "dicatet", "ya", "iya", "oh",
           "deh", "dong", "deng", "aja", "sih", "nih", "tuh", "dulu", "yang", "itu", "ini",
           "beli", "promo", "terakhir", "tolong", "baru", "nah", "oke", "yaa", "transaksi", "catatan", "udah", "sudah"}
KATA_REFERENSI = {"tadi", "barusan", "terakhir"}   # menunjuk transaksi sebelumnya

# Ejaan pecahan yang salah dengar oleh Whisper (tes mic Arthur, 19 Des). Dibetulkan DI SINI,
# bukan dengan melatih ulang STT. Nama barang yang salah dengar ("tulur") bukan urusan di sini:
# dibiarkan apa adanya dan dicocokkan ke katalog oleh backend (fuzzy match).
EJAAN_TUNGGAL = {"stengah": "setengah", "setngah": "setengah",
                 "seper-empat": "seperempat", "seprempat": "seperempat", "sepap": "seprapat"}
AWAL_SEPEREMPAT = {"seper", "sepra", "seperang", "seprang", "sepera"}   # + "empat"
AWAL_SEPRAPAT = {"seper", "sepra", "sepera"}                            # + "pat"
PECAHAN_BAKU = ("setengah", "seperempat", "seprapat")


def _beda_satu(a: str, b: str) -> bool:
    """True kalau a dan b beda paling banyak satu huruf (ganti, hilang, atau tambah)."""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]:
        i += 1
    if len(a) == len(b):
        return a[i + 1:] == b[i + 1:]
    return a[i:] == b[i + 1:]


_VOKAB = {}


def _kosakata(katalog) -> set:
    """Semua kata yang muncul di nama katalog (supaya nama barang tidak ikut dibetulkan)."""
    k = id(katalog)
    if k not in _VOKAB:
        _VOKAB[k] = {w for cands in katalog.values() for c in cands for w in c}
    return _VOKAB[k]


def normalisasi_ejaan(kata: List[str], katalog) -> List[str]:
    """Samakan ejaan kata pecahan hasil Whisper sebelum dibaca sebagai angka:
      "stengah" -> setengah | "seper empat", "sepra empat", "seperang empat", "seper-empat" -> seperempat
      "sepap", "sepra pat" -> seprapat | "tiga per empat" -> tiga perempat
    Kata yang terpecah dua digabung dulu. Sisanya: kata (>= 6 huruf, bukan kata di katalog)
    yang beda satu huruf dari setengah / seperempat / seprapat dianggap kata itu."""
    vokab = _kosakata(katalog)
    out, i = [], 0
    while i < len(kata):
        w = kata[i]
        nxt = kata[i + 1] if i + 1 < len(kata) else None
        if nxt == "empat" and w in AWAL_SEPEREMPAT:
            out.append("seperempat"); i += 2; continue
        if nxt == "pat" and w in AWAL_SEPRAPAT:
            out.append("seprapat"); i += 2; continue
        if nxt == "empat" and w == "per" and out:
            out.append("perempat"); i += 2; continue
        if w in EJAAN_TUNGGAL:
            out.append(EJAAN_TUNGGAL[w])
        elif len(w) >= 6 and w not in vokab and w not in PECAHAN_BAKU:
            out.append(next((b for b in PECAHAN_BAKU if _beda_satu(w, b)), w))
        else:
            out.append(w)
        i += 1
    return out


# =========================================================================
# 2. KATALOG (hanya untuk melindungi nama barang, bukan untuk menebak merek)
# =========================================================================
def tokenisasi(teks: str) -> List[str]:
    """Langkah 1: huruf kecil, koma jadi pemisah, pecah jadi kata.
    Angka desimal "1,5" tetap satu kata. "head & shoulders" dan "oral-b" tetap utuh."""
    t = teks.lower()
    t = re.sub(r"(?<=\d),(?=\d)", ".", t)
    return re.findall(r"\d+(?:\.\d+)?|[a-z][a-z0-9]*(?:[-'][a-z0-9]+)*|&|,", t)


def _cari_katalog():
    for p in (os.environ.get("SOWARA_CATALOG"),
              os.path.join(HERE, "catalog.json"),
              os.path.join(HERE, "..", "data", "catalog.json")):
        if p and os.path.exists(p):
            return p
    return None


@functools.lru_cache(maxsize=4)
def muat_katalog(path: Optional[str] = None):
    """Kembalikan {kata_pertama: [tuple_kata, ...]} (terpanjang dulu).
    Sumber: nama produk, merek, alias di catalog.json, ditambah rasa di rasa.csv
    (kalau ada). Kalau katalog tidak ditemukan, ekstrak() tetap jalan tanpa perlindungan."""
    path = path or _cari_katalog()
    if not path or not os.path.exists(path):
        return {}
    names = set()
    with open(path, encoding="utf-8") as fh:
        for p in json.load(fh):
            names.add(p.get("nama", ""))
            names.update(p.get("alias", []))
            for m in p.get("merek", []):
                names.add(m.get("nama", ""))
                names.update(m.get("alias", []))
    rasa = os.path.join(os.path.dirname(path), "rasa.csv")
    if os.path.exists(rasa):
        with open(rasa, encoding="utf-8-sig", newline="") as fh:
            for r in csv.DictReader(fh):
                names.update(x for x in (r.get("rasa") or "").split(";"))
    index = {}
    for n in names:
        toks = tuple(tokenisasi(n))
        if toks:
            index.setdefault(toks[0], set()).add(toks)
    return {k: sorted(v, key=len, reverse=True) for k, v in index.items()}


def tandai_katalog(kata: List[str], katalog) -> List[bool]:
    """Tandai kata yang bagian dari nama produk/merek di katalog (kecocokan terpanjang).
    Kata yang dilindungi tidak dibaca sebagai angka, satuan, atau kata aksi:
    "kopi sachet luwak", "teh 2 tang", "dua kelinci", "obat masuk angin"."""
    lindung = [False] * len(kata)
    i = 0
    while i < len(kata):
        for cand in katalog.get(kata[i], ()):
            if tuple(kata[i:i + len(cand)]) == cand:
                for k in range(i, i + len(cand)):
                    lindung[k] = True
                i += len(cand) - 1
                break
        i += 1
    return lindung


# =========================================================================
# 3. LABEL PER KATA
# =========================================================================
@dataclass
class Tok:
    kind: str            # KATA, AKSI, BATAL, UBAH, JADI, KOREKSI, GRATIS, SEP, STOK, HARGA, RIBU, PENGISI
    teks: str
    nilai: Optional[str] = None
    lindung: bool = False


def beri_label(kata: List[str], katalog) -> List[Tok]:
    """Langkah 2: tiap kata diberi satu label. Frasa tetap digabung dulu."""
    lindung = tandai_katalog(kata, katalog)
    out, i = [], 0
    while i < len(kata):
        if lindung[i]:
            out.append(Tok("KATA", kata[i], lindung=True))
            i += 1
            continue
        if i + 1 < len(kata) and not lindung[i + 1] and (kata[i], kata[i + 1]) in FRASA:
            kind, nilai = FRASA[(kata[i], kata[i + 1])]
            out.append(Tok(kind, kata[i] + " " + kata[i + 1], nilai))
            i += 2
            continue
        w = kata[i]
        if w in KATA_AKSI:
            out.append(Tok("AKSI", w, KATA_AKSI[w]))
        elif w in KATA_TANDA:
            out.append(Tok(KATA_TANDA[w][0], w))
        elif w in PENGISI:
            out.append(Tok("PENGISI", w))
        else:
            out.append(Tok("KATA", w))
        i += 1
    return out


# =========================================================================
# 4. ANGKA
# =========================================================================
def _kata(toks, k):
    """Teks kata ke-k kalau itu kata biasa yang tidak dilindungi katalog, selain itu None."""
    if 0 <= k < len(toks) and toks[k].kind == "KATA" and not toks[k].lindung:
        return toks[k].teks
    return None


def _bilangan_bulat(toks, i):
    """Bilangan kata: satu..sembilan, sepuluh, sebelas, N belas, N puluh (+ satuan),
    seratus, N ratus (+ puluhan/satuan). Kembalikan (nilai, indeks_berikutnya) atau (None, i)."""
    w = lambda k: _kata(toks, k)
    j, total, ada = i, 0, False
    if w(j) == "seratus":
        total, j, ada = 100, j + 1, True
    elif w(j) in DIGIT and DIGIT[w(j)] > 0 and w(j + 1) == "ratus":
        total, j, ada = DIGIT[w(j)] * 100, j + 2, True
    a = w(j)
    if a == "sepuluh":
        total, j, ada = total + 10, j + 1, True
    elif a == "sebelas":
        total, j, ada = total + 11, j + 1, True
    elif a in DIGIT and DIGIT[a] > 0 and w(j + 1) == "belas":
        total, j, ada = total + 10 + DIGIT[a], j + 2, True
    elif a in DIGIT and DIGIT[a] > 0 and w(j + 1) == "puluh":
        total, j, ada = total + DIGIT[a] * 10, j + 2, True
        b = w(j)
        if b in DIGIT and DIGIT[b] > 0 and w(j + 1) not in ("puluh", "belas", "ratus"):
            total, j = total + DIGIT[b], j + 1
    elif a in DIGIT and DIGIT[a] > 0 and w(j + 1) not in ("puluh", "belas", "ratus"):
        total, j, ada = total + DIGIT[a], j + 1, True
    return (total, j) if ada else (None, i)


def baca_angka(toks, i):
    """Baca bilangan mulai dari token ke-i. Kembalikan (nilai, indeks_berikutnya) atau None.
    Bentuk: digit (5, 24, 1.5), kata (dua puluh lima), dan pecahan:
      setengah = 0.5 | seperempat / seprapat = 0.25 | tiga perempat = 0.75 (N perempat = N/4)
      N setengah = N + 0.5 | N seperempat = N + 0.25 | "satu koma lima" = 1.5 (koma = desimal)"""
    a = _kata(toks, i)
    if a is None:
        return None
    if re.fullmatch(r"\d+(?:\.\d+)?", a):
        nilai = float(a) if "." in a else int(a)
        j = i + 1
    else:
        nilai, j = _bilangan_bulat(toks, i)
        if nilai is None:
            if a == "setengah":
                return 0.5, i + 1
            if a in ("seperempat", "seprapat"):
                return 0.25, i + 1
            return None
    nxt = _kata(toks, j)
    if nxt == "setengah":
        return nilai + 0.5, j + 1
    if nxt in ("seperempat", "seprapat"):
        return nilai + 0.25, j + 1
    if nxt == "perempat" and nilai in (1, 2, 3):
        return nilai / 4, j + 1
    if nxt == "koma":
        digits, k = "", j + 1
        while True:
            d = _kata(toks, k)
            if d in DIGIT:
                digits += str(DIGIT[d])
            elif d is not None and re.fullmatch(r"\d", d):
                digits += d
            else:
                break
            k += 1
        if digits:
            return float(f"{nilai}.{digits}"), k
    return nilai, j


def _rapi(x):
    """5.0 -> 5, 1.5 tetap 1.5."""
    if x is None:
        return None
    return int(x) if float(x).is_integer() else x


# =========================================================================
# 5. KLAUSA DAN SEGMEN
# =========================================================================
@dataclass
class Seg:
    """Satu barang (calon satu entri transaksi)."""
    aksi: Optional[str] = None       # terjual|masuk|habis|abis|ubah|batal (mentah)
    aksi_sendiri: bool = False       # kata aksi diucapkan di klausa ini (bukan warisan)
    jumlah: Optional[float] = None
    satuan: Optional[str] = None
    nama: List[str] = field(default_factory=list)
    bonus: int = 0
    nominal: bool = False            # ada nominal rupiah (diabaikan)
    salin: bool = False              # jumlah dipakai bersama beberapa barang
    jumlah_asli: bool = True


@dataclass
class Klausa:
    tokens: List[Tok]
    koreksi: bool = False


def _isi(tok: Tok) -> bool:
    """Token yang membawa isi transaksi (bukan pengisi atau penanda)."""
    return tok.kind in ("KATA", "AKSI")


def pecah_klausa(toks: List[Tok]) -> List[Klausa]:
    """Langkah 4: pecah di pemisah. Penanda koreksi (eh, ralat, maksudnya, bukan, dan
    "ganti jadi"/"jadi" setelah ada kata aksi) membuka klausa koreksi baru. Penanda di awal
    kalimat atau penanda tanpa isi di depannya hanya pengisi."""
    ada_aksi_awal = False
    hasil: List[Klausa] = []
    cur = Klausa([])
    menunggu = False             # klausa koreksi kosong ("eh bukan,") -> klausa berikutnya koreksi

    def tutup():
        nonlocal cur, menunggu
        isi = any(_isi(t) for t in cur.tokens)
        tanda = any(t.kind in ("KOREKSI", "UBAH", "JADI") for t in cur.tokens)
        if cur.tokens:
            if menunggu and isi:
                cur.koreksi, menunggu = True, False
            elif not isi and (tanda or cur.koreksi):
                menunggu = True
            hasil.append(cur)
        cur = Klausa([])

    def ada_isi_sebelum():
        return any(any(_isi(t) for t in k.tokens) for k in hasil) or any(_isi(t) for t in cur.tokens)

    for t in toks:
        if t.kind == "SEP":
            tutup()
            continue
        pemicu = t.kind == "KOREKSI" or (t.kind in ("UBAH", "JADI") and ada_aksi_awal)
        if pemicu and ada_isi_sebelum():
            if any(_isi(x) for x in cur.tokens):
                tutup()
            cur.koreksi = True
        cur.tokens.append(t)
        if t.kind == "AKSI":
            ada_aksi_awal = True
    tutup()
    return hasil


def _lewati_ribu(toks, j):
    while j < len(toks) and toks[j].kind == "RIBU":
        j += 1
    return j


def _lewati_per_satuan(toks, j):
    """Harga per satuan ("lima ribu sebungkus", "tiga ribu per bungkus") bukan jumlah."""
    w = _kata(toks, j)
    if w and (re.fullmatch(r"se([a-z]+)", w) and w[2:] in SATUAN):
        return j + 1
    if w == "per" and _kata(toks, j + 1) in SATUAN:
        return j + 2
    return j


def baca_kuantitas(toks, i):
    """Jumlah + satuan di posisi i. Kembalikan (jenis, nilai, satuan, indeks_berikutnya):
      ("qty", 12, "bungkus", j) | ("nominal", None, None, j) | None.
    "sebungkus" = 1 bungkus. Satuan hanya dihitung kalau langsung sesudah angka, jadi kata
    mirip satuan di dalam nama ("kopi sachet") tetap nama."""
    w = _kata(toks, i)
    if w is None:
        return None
    m = re.fullmatch(r"se([a-z]+)", w)
    if m and m.group(1) in SATUAN:
        nilai, j = 1, i + 1
        if _kata(toks, j) == "setengah" and _kata(toks, j + 1) not in SATUAN:
            nilai, j = 1.5, j + 1               # "sekilo setengah" = 1.5 kg
        return ("qty", nilai, SATUAN_SAMA.get(m.group(1), m.group(1)), j)
    a = baca_angka(toks, i)
    if a is None:
        return None
    nilai, j = a
    if j < len(toks) and toks[j].kind == "RIBU":
        return ("nominal", None, None, _lewati_per_satuan(toks, _lewati_ribu(toks, j)))
    s = _kata(toks, j)
    if s in SATUAN:
        j += 1
        if _kata(toks, j) == "setengah" and _kata(toks, j + 1) not in SATUAN:
            nilai, j = nilai + 0.5, j + 1       # "satu kilo setengah" = 1.5 kg
        return ("qty", nilai, SATUAN_SAMA.get(s, s), j)
    return ("qty", nilai, None, j)


def parse_klausa(toks: List[Tok]) -> List[Seg]:
    """Langkah 5: isi klausa. Kembalikan satu Seg per barang. Lebih dari satu pola
    "jumlah satuan" tanpa pemisah ("teh pucuk dua botol oreo tiga bungkus") dipecah:
    kalau ada nama sebelum jumlah pertama, jumlah ada di belakang nama; kalau tidak, di depan."""
    ev, i = [], 0
    while i < len(toks):
        t = toks[i]
        if t.kind == "AKSI":
            ev.append(("aksi", t.nilai)); i += 1
        elif t.kind == "BATAL":
            ev.append(("aksi", "batal")); i += 1
        elif t.kind in ("UBAH", "JADI"):
            ev.append(("aksi", "ubah")); i += 1
        elif t.kind == "GRATIS":
            a = baca_angka(toks, i + 1)
            if a:
                ev.append(("bonus", a[0]))
                j = a[1]
                if _kata(toks, j) in SATUAN:
                    j += 1
                i = j
            else:
                i += 1
        elif t.kind == "HARGA":
            a = baca_angka(toks, i + 1)
            j = _lewati_per_satuan(toks, _lewati_ribu(toks, a[1] if a else i + 1))
            ev.append(("nominal",)); i = j
        elif t.kind == "RIBU":
            ev.append(("nominal",)); i = _lewati_per_satuan(toks, i + 1)
        elif t.kind == "KATA":
            q = None if t.lindung else baca_kuantitas(toks, i)
            if q and q[0] == "qty":
                ev.append(("qty", q[1], q[2])); i = q[3]
            elif q:
                ev.append(("nominal",)); i = q[3]
            else:
                ev.append(("nama", t.teks)); i += 1
        else:
            i += 1   # PENGISI, STOK, KOREKSI

    qs = [k for k, e in enumerate(ev) if e[0] == "qty"]
    if len(qs) <= 1:
        spans = [(0, len(ev))]
    elif any(e[0] == "nama" for e in ev[:qs[0]]):          # nama jumlah nama jumlah
        batas = [0] + [q + 1 for q in qs[:-1]] + [len(ev)]
        spans = list(zip(batas[:-1], batas[1:]))
    else:                                                    # jumlah nama jumlah nama
        mulai = [0] + qs[1:]
        spans = list(zip(mulai, mulai[1:] + [len(ev)]))

    segs = []
    for a, b in spans:
        s = Seg()
        for e in ev[a:b]:
            if e[0] == "aksi" and s.aksi is None:
                s.aksi = e[1]
            elif e[0] == "qty":
                s.jumlah, s.satuan = e[1], e[2]
            elif e[0] == "nama":
                s.nama.append(e[1])
            elif e[0] == "bonus":
                s.bonus = int(_rapi(e[1]))
            elif e[0] == "nominal":
                s.nominal = True
        if s.bonus and s.aksi is None:
            s.aksi = "terjual"          # "beli N gratis M" selalu penjualan
        segs.append(s)
    return segs


# =========================================================================
# 6. KOREKSI DAN PEMBATALAN DALAM KALIMAT
# =========================================================================
def _stem(w):
    return w[:-3] if w.endswith("nya") and len(w) > 5 else w


def _irisan(a: List[str], b: List[str]) -> float:
    """Kemiripan nama (0..1): kata yang sama dibagi kata terpanjang. "kopi luwaknya" ~ "kopi luwak"."""
    sa, sb = [_stem(x) for x in a], [_stem(x) for x in b]
    if not sa or not sb:
        return 0.0
    sama = sum(1 for x in sa if x in sb)
    return sama / max(len(sa), len(sb))


def terapkan_koreksi(segs: List[Seg], klausa: Klausa) -> None:
    """Koreksi terakhir menang. Mengubah `segs` di tempat.
      - klausa batal ("eh X ga jadi deng", "ralat X batal"): buang barang X (tanpa nama: yang terakhir)
      - ada jumlah: ganti jumlah (satuan diganti hanya kalau disebut)
      - hanya nama ("maksudnya huggies"): ganti nama barang terakhir"""
    baru = parse_klausa(klausa.tokens)
    s = baru[-1] if baru else Seg()
    batal = any(t.kind == "BATAL" for t in klausa.tokens)
    cocok, skor = None, 0.0
    for g in segs:
        k = _irisan(s.nama, g.nama)
        if k >= skor and k > 0:
            cocok, skor = g, k
    if batal:
        if not s.nama:
            segs.pop()
        elif cocok is not None:
            segs.remove(cocok)
        return
    target = cocok if cocok is not None else segs[-1]
    if s.nama and (s.jumlah is None or cocok is None):
        target.nama = s.nama            # "maksudnya huggies", "eh bukan, es teh satu gelas"
    if s.jumlah is not None:
        target.jumlah = s.jumlah
        if s.satuan:
            target.satuan = s.satuan
        target.nominal = False
    if s.bonus:
        target.bonus = s.bonus


# =========================================================================
# 7. MODE KALIMAT: batal berdiri sendiri, ubah_jumlah (a) dan (b)
# =========================================================================
def _ada_angka(toks) -> bool:
    return any(baca_angka(toks, i) for i in range(len(toks)))


def _cari_penanda_ubah_b(toks):
    """Bentuk (b): "wafer yang tadi eh jadi enam aja", "yang tadi maksudnya tiga aja".
    Cari penanda (eh/maksudnya/jadi/...) yang di depannya ada rujukan (tadi/barusan) atau
    angka lama, dan di belakangnya ada angka baru. Kembalikan indeks penanda atau None."""
    for k, t in enumerate(toks):
        if t.kind in ("KOREKSI", "JADI", "UBAH"):
            depan, belakang = toks[:k], toks[k + 1:]
            rujukan = any(x.kind == "PENGISI" and x.teks in KATA_REFERENSI for x in depan)
            if (_ada_angka(depan) or (rujukan and t.kind != "UBAH")) and _ada_angka(belakang):
                return k
    return None


def tentukan_mode(toks: List[Tok]) -> str:
    """Kalimat tanpa kata aksi (laku/masuk/...) bisa jadi:
      batal   : "kopi tiga sachet ga jadi", "cancel yang barusan"
      ubah_a  : atur stok ("stok aqua jadi dua belas dus", "koreksi jadi ...")
      ubah_b  : koreksi transaksi sebelumnya ("wafer yang tadi eh jadi enam aja")
    selain itu "biasa". Kalimat dengan kata aksi selalu "biasa" (koreksi dan batal di dalamnya
    ditangani terapkan_koreksi)."""
    if any(t.kind == "AKSI" for t in toks):
        return "biasa"
    if any(t.kind == "BATAL" for t in toks):
        return "batal"
    ada_ubah = any(t.kind in ("UBAH", "JADI") for t in toks)
    if ada_ubah and any(t.kind == "STOK" for t in toks):
        return "ubah_a"                     # "stok aqua jadi dua belas dus"
    if _cari_penanda_ubah_b(toks) is not None:
        return "ubah_b"                     # "yang tiga tadi ganti jadi lima belas"
    if any(t.kind == "UBAH" for t in toks):
        return "ubah_a"                     # "koreksi jadi teh pucuk lima bungkus"
    return "biasa"


# =========================================================================
# 8. WARISAN, JENIS, STATUS
# =========================================================================
def warisi_aksi(segs: List[Seg]) -> None:
    """Barang tanpa kata aksi memakai aksi barang sebelumnya; kalau belum ada, aksi sesudahnya.
    ("supermi dua sama pop mie tiga laku": keduanya terjual). Aksi milik barang itu menang."""
    for s in segs:
        s.aksi_sendiri = s.aksi is not None
    for k, s in enumerate(segs):
        if s.aksi is None:
            for g in reversed(segs[:k]):
                if g.aksi:
                    s.aksi = g.aksi
                    break
            else:
                for g in segs[k + 1:]:
                    if g.aksi:
                        s.aksi = g.aksi
                        break


def bagi_nama(segs: List[Seg]) -> None:
    """Satu barang dua satuan: "satu dus dan lima bungkus indomie" -> dua entri dengan nama
    yang sama. Entri yang punya jumlah tapi tidak punya nama memakai nama tetangganya."""
    for k, s in enumerate(segs):
        if s.jumlah is not None and not s.nama:
            for g in list(reversed(segs[:k])) + segs[k + 1:]:
                if g.nama:
                    s.nama = list(g.nama)
                    break


def salin_jumlah(segs: List[Seg]) -> None:
    """Dua barang atau lebih dengan SATU jumlah di akhir ("teh sosro dan teh pucuk empat botol"):
    jumlah dan satuan disalin ke barang tanpa jumlah, semuanya ditandai perlu konfirmasi."""
    for k, s in enumerate(segs):
        if s.jumlah is None and s.nama and not s.nominal and s.aksi not in ("habis", "batal"):
            for g in segs[k + 1:]:
                # "abis A dan B tiga bungkus" dan "A sama B abis tiga bungkus": jumlah dipakai bersama.
                # Kalau A dan B sama-sama punya "abis" sendiri ("A abis, B abis tiga"), A habis.
                if g.jumlah is not None and not (s.aksi == "abis" and s.aksi_sendiri and g.aksi_sendiri):
                    s.jumlah, s.satuan, s.salin, s.jumlah_asli = g.jumlah, g.satuan, True, False
                    g.salin = True
                    break


def tentukan_jenis(s: Seg) -> Optional[str]:
    """abis + jumlah (atau nominal) = terjual; abis tanpa jumlah = habis. Tanpa kata aksi: None
    (jenis tidak ditebak, lihat ekstrak)."""
    if s.aksi == "abis":
        return "terjual" if (s.jumlah is not None or s.nominal) else "habis"
    if s.aksi == "ubah":
        return "ubah_jumlah"
    return s.aksi


def buat_item(s: Seg, jenis: str, target=None, catatan="") -> dict:
    barang = " ".join(s.nama) if s.nama else None
    return {"barang": barang, "jumlah": _rapi(s.jumlah), "satuan": s.satuan, "jenis": jenis,
            "harga": None, "bonus": s.bonus, "target": target, "catatan": catatan}


# =========================================================================
# 9. FUNGSI UTAMA
# =========================================================================
def ekstrak(teks: str, katalog_path: Optional[str] = None) -> dict:
    """Ubah satu kalimat menjadi {"status", "transaksi"} (kontrak prompt_v1). Tidak pernah error
    untuk kalimat apa pun: yang tidak dikenali jadi tidak_ada_transaksi."""
    katalog = muat_katalog(katalog_path)
    toks = beri_label(normalisasi_ejaan(tokenisasi(teks or ""), katalog), katalog)
    mode = tentukan_mode(toks)

    if mode == "ubah_b":
        k = _cari_penanda_ubah_b(toks)
        lama = parse_klausa([t for t in toks[:k] if t.kind not in ("KOREKSI", "JADI")])
        baru = parse_klausa(toks[k + 1:])
        nama = [w for s in lama for w in s.nama]
        s = next((x for x in reversed(baru) if x.jumlah is not None), Seg())
        s.nama = nama
        return {"status": "ok", "transaksi": [buat_item(s, "ubah_jumlah", target="terakhir")]}

    klausa = pecah_klausa(toks)
    ada_aksi = any(t.kind == "AKSI" for t in toks)
    segs: List[Seg] = []
    for k in klausa:
        batal_dalam = ada_aksi and any(t.kind == "BATAL" for t in k.tokens)
        if (k.koreksi or batal_dalam) and segs:
            terapkan_koreksi(segs, k)
        else:
            segs.extend(parse_klausa(k.tokens))

    if mode == "batal":
        isi = [s for s in segs if s.nama or s.jumlah is not None]
        segs = isi or [Seg()]
        items = []
        for s in segs:
            nama = " ".join(s.nama) if s.nama else None
            items.append(buat_item(s, "batal", target=nama or "terakhir"))
        return {"status": "ok", "transaksi": items}

    if mode == "ubah_a":
        for s in segs:
            s.aksi = "ubah"
        segs = [s for s in segs if s.nama or s.jumlah is not None]
    else:
        warisi_aksi(segs)
    bagi_nama(segs)
    salin_jumlah(segs)

    kata_katalog = any(t.lindung for t in toks)
    items, perlu = [], False
    for s in segs:
        jenis = tentukan_jenis(s)
        catatan = ""
        if jenis is None:
            # tanpa kata aksi: hanya dianggap transaksi kalau ada bukti (jumlah + satuan, nama katalog).
            # Jenis TIDAK ditebak: jenis null, perlu_konfirmasi (Arthur, 18 Des).
            if s.jumlah is None and not s.nominal:
                continue
            if not (s.satuan or kata_katalog):
                continue
            catatan, perlu = "kata aksi tidak disebut", True
        if jenis == "habis":
            s.jumlah = None
        elif jenis in ("terjual", "masuk", "ubah_jumlah") and s.jumlah is None:
            catatan, perlu = "jumlah tidak disebut", True
        if s.salin:
            catatan = (catatan + "; " if catatan else "") + "satu jumlah untuk beberapa barang"
            perlu = True
        if not s.nama:
            # kecuali batal dan ubah_jumlah bentuk (b) (keduanya memakai target="terakhir" dan
            # tidak lewat sini), setiap entri harus punya nama barang
            catatan = (catatan + "; " if catatan else "") + "nama barang tidak disebut"
            perlu = True
        items.append(buat_item(s, jenis, catatan=catatan))
    if not items:
        return {"status": "tidak_ada_transaksi", "transaksi": []}
    return {"status": "perlu_konfirmasi" if perlu else "ok", "transaksi": items}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit('pakai: python ekstrak.py "laku dua belas bungkus indomie goreng"')
    print(json.dumps(ekstrak(" ".join(sys.argv[1:])), ensure_ascii=False))
