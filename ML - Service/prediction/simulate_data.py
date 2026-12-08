"""Isi database dengan data DUMMY 90 hari. Jalankan: python simulate_data.py
PERINGATAN: ini data simulasi, jangan dilaporkan sebagai hasil asli."""
from datetime import date, datetime, timedelta
import numpy as np
from db import init_db

rng = np.random.default_rng(42)
HARI = 90

# nama, satuan_dasar, harga_jual, rata-rata terjual/hari, konversi {satuan: isi}
BARANG = [
    ("indomie goreng",   "bungkus", 3500, 14, {"dus": 40}),
    ("teh botol",        "botol",   5000,  9, {"dus": 24}),
    ("aqua botol",       "botol",   4000, 12, {"dus": 24}),
    ("kapal api sachet", "sachet",  2000, 10, {"renceng": 10}),
    ("silverqueen",      "batang", 15000,  2, {"dus": 12}),
    ("gula pasir",       "kg",     18000,  3, {}),
    ("minyak goreng",    "liter",  20000,  3, {}),
    ("sabun mandi",      "batang",  3500,  3, {"dus": 72}),
    ("pop mie",          "cup",     6000,  5, {"dus": 24}),
    ("sarimie",          "bungkus", 3000,  6, {"dus": 40}),
]
# Senin..Minggu: warung lebih ramai di akhir pekan
FAKTOR_HARI = [0.9, 0.9, 0.95, 1.0, 1.15, 1.3, 1.2]


def main():
    conn = init_db(reset=True)
    cur = conn.cursor()
    awal = date.today() - timedelta(days=HARI - 1)

    info = {}
    for nama, sd, harga, rata, konv in BARANG:
        cur.execute(
            "INSERT INTO barang (nama, satuan_dasar, harga_jual) VALUES (%s,%s,%s) RETURNING id",
            (nama, sd, harga))
        bid = cur.fetchone()["id"]
        for satuan, isi in konv.items():
            cur.execute(
                "INSERT INTO konversi_satuan (barang_id, satuan, isi) VALUES (%s,%s,%s)",
                (bid, satuan, isi))
        info[nama] = {"id": bid, "harga": harga, "rata": rata, "sd": sd,
                      "dus": konv.get("dus") or konv.get("renceng"),
                      "satuan_pack": "dus" if "dus" in konv else "renceng",
                      "stok": 0}

    def tulis(bid, jenis, jumlah_asli, satuan, jumlah_dasar, harga, waktu):
        cur.execute(
            """INSERT INTO transaksi (barang_id, jenis, jumlah_asli, satuan,
               jumlah_dasar, harga_satuan, total, waktu)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (bid, jenis, jumlah_asli, satuan, jumlah_dasar, harga,
             int(jumlah_dasar * harga) if jenis == "terjual" else 0, waktu))

    for i in range(HARI):
        hari = awal + timedelta(days=i)
        faktor = FAKTOR_HARI[hari.weekday()] * (1 + 0.003 * i)   # tren naik pelan
        if hari.day <= 5:
            faktor *= 1.15                                       # awal bulan (gajian)
        for nama, d in info.items():
            # restock kalau stok tipis (pagi hari)
            if d["stok"] < 3 * d["rata"]:
                waktu = datetime.combine(hari, datetime.min.time()) + timedelta(hours=6)
                if d["dus"]:
                    tulis(d["id"], "masuk", 1, d["satuan_pack"], d["dus"], 0, waktu)
                    d["stok"] += d["dus"]
                else:
                    jml = d["rata"] * 10
                    tulis(d["id"], "masuk", jml, d["sd"], jml, 0, waktu)
                    d["stok"] += jml
            # penjualan hari itu, dipecah jadi 1-3 transaksi
            permintaan = int(rng.poisson(d["rata"] * faktor))
            terjual = min(permintaan, int(d["stok"]))
            if terjual <= 0:
                continue
            k = min(int(rng.integers(1, 4)), terjual)
            for b in np.array_split(np.full(terjual, 1), k):
                jam = int(rng.integers(7, 21)); menit = int(rng.integers(0, 60))
                waktu = datetime.combine(hari, datetime.min.time()) + timedelta(hours=jam, minutes=menit)
                jml = int(b.sum())
                tulis(d["id"], "terjual", jml, d["sd"], jml, d["harga"], waktu)
            d["stok"] -= terjual

    # rapikan tanggal riwayat harga awal supaya sama dengan awal simulasi
    cur.execute("UPDATE riwayat_harga SET berlaku_sejak = %s",
                (datetime.combine(awal, datetime.min.time()),))
    conn.commit()
    cur.execute("SELECT COUNT(*) AS n FROM transaksi")
    n = cur.fetchone()["n"]
    print(f"Selesai: {len(BARANG)} barang, {n} transaksi, {HARI} hari.")


if __name__ == "__main__":
    main()