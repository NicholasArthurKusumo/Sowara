"""Model prediksi penjualan harian per barang + evaluasi MAE vs baseline.
Jalankan: python forecast.py"""
import numpy as np
import pandas as pd
from db import connect


def load_daily(conn):
    """Penjualan harian per barang (satuan dasar). Hari tanpa penjualan = 0."""
    with conn.cursor() as cur:
        cur.execute(
            """SELECT waktu::date AS tanggal, barang_id, SUM(jumlah_dasar)::float8 AS qty
               FROM transaksi WHERE jenis = 'terjual' AND status = 'tersimpan'
               GROUP BY 1, 2""")
        rows = cur.fetchall()
    if not rows:
        raise SystemExit("Belum ada data penjualan. Jalankan simulate_data.py dulu.")
    df = pd.DataFrame(rows)
    df["tanggal"] = pd.to_datetime(df["tanggal"])
    wide = df.pivot(index="tanggal", columns="barang_id", values="qty")
    semua_hari = pd.date_range(wide.index.min(), wide.index.max(), freq="D")
    return wide.reindex(semua_hari).fillna(0.0)


# Tiap model: (hist, hari) -> prediksi. hist = penjualan harian SEBELUM `hari`.
def baseline_kemarin(hist, hari):
    return hist.iloc[-1]


def rata_rata_7(hist, hari):
    return hist.iloc[-7:].mean()


def rata_rata_hari_sama(hist, hari, minggu=4):
    sama = hist[hist.index.day_of_week == hari.day_of_week].iloc[-minggu:]
    return sama.mean() if len(sama) else hist.iloc[-7:].mean()


def hari_sama_plus_tren(hist, hari):
    dasar = rata_rata_hari_sama(hist, hari)
    minggu_ini, minggu_lalu = hist.iloc[-7:].sum(), hist.iloc[-14:-7].sum()
    rasio = minggu_ini / minggu_lalu if minggu_lalu > 0 else 1.0
    return dasar * float(np.clip(rasio, 0.9, 1.1))


MODELS = {
    "baseline (sama dengan kemarin)": baseline_kemarin,
    "rata-rata 7 hari": rata_rata_7,
    "rata-rata hari yang sama (4 minggu)": rata_rata_hari_sama,
    "hari yang sama + tren": hari_sama_plus_tren,
}
BASELINE = "baseline (sama dengan kemarin)"


def evaluate(daily, test_days=28):
    """Prediksi 1 hari ke depan untuk tiap hari di `test_days` terakhir,
    hanya memakai data SEBELUM hari itu (tidak ada kebocoran data)."""
    assert len(daily) >= test_days + 14, "Data terlalu sedikit untuk evaluasi"
    baris = []
    for bid in daily.columns:
        s = daily[bid]
        for hari in daily.index[-test_days:]:
            hist = s[s.index < hari]
            for nama, f in MODELS.items():
                baris.append((bid, hari, nama, abs(f(hist, hari) - s[hari])))
    err = pd.DataFrame(baris, columns=["barang_id", "tanggal", "model", "abs_err"])
    return err.groupby("model")["abs_err"].mean().reindex(list(MODELS))


def cetak_hasil(mae):
    base = mae[BASELINE]
    print(f"{'Model':40s} {'MAE':>7s}  {'vs baseline':>11s}")
    for nama, v in mae.items():
        sel = "-" if nama == BASELINE else f"{(base - v) / base * 100:+.1f}%"
        print(f"{nama:40s} {v:7.3f}  {sel:>11s}")
    print("\nMAE = rata-rata selisih absolut (satuan/hari). Makin kecil makin baik;")
    print("'vs baseline' positif = lebih baik dari baseline.")


if __name__ == "__main__":
    with connect() as conn:
        daily = load_daily(conn)
    print(f"Data: {len(daily)} hari, {daily.shape[1]} barang\n")
    cetak_hasil(evaluate(daily))