"""Saran stok 7 hari ke depan. Jalankan: python saran_stok.py  (atau --json untuk backend)"""
import json
import math
import sys
from db import connect
from forecast import MODELS, evaluate, load_daily
import pandas as pd


def saran_stok(conn, horizon=7, safety=1.2):
    daily = load_daily(conn)
    mae = evaluate(daily)
    nama_model = mae.idxmin()
    f = MODELS[nama_model]
    mulai = daily.index[-1] + pd.Timedelta(days=1)
    hari_depan = [mulai + pd.Timedelta(days=i) for i in range(horizon)]

    # satuan pack terbesar per barang (dus/renceng), kalau ada
    pack = {}
    with conn.cursor() as cur:
        cur.execute("SELECT barang_id, satuan, isi::float8 AS isi FROM konversi_satuan ORDER BY isi")
        for r in cur.fetchall():
            pack[r["barang_id"]] = (r["satuan"], r["isi"])
        cur.execute("SELECT barang_id, nama, satuan_dasar, stok::float8 AS stok FROM v_stok")
        daftar = cur.fetchall()

    hasil = []
    for r in daftar:
        bid, stok = r["barang_id"], r["stok"]
        if bid in daily.columns:
            hist = daily[bid]
            butuh = sum(max(f(hist, h), 0) for h in hari_depan)
        else:
            butuh = 0.0   # belum ada riwayat penjualan
        target = math.ceil(butuh * safety)
        beli = max(0, math.ceil(target - stok))
        per_hari = butuh / horizon
        item = {
            "barang": r["nama"], "satuan_dasar": r["satuan_dasar"],
            "stok_sekarang": round(stok, 1),
            "prediksi_terjual_7_hari": round(butuh, 1),
            "hari_tersisa": round(stok / per_hari, 1) if per_hari > 0 else None,
            "saran_beli": beli,
        }
        if bid in pack and beli > 0:
            satuan, isi = pack[bid]
            item["saran_beli_pack"] = f"{math.ceil(beli / isi)} {satuan}"
        hasil.append(item)
    hasil.sort(key=lambda x: (x["hari_tersisa"] is None, x["hari_tersisa"] or 0))
    return {"model": nama_model, "horizon_hari": horizon, "saran": hasil}


if __name__ == "__main__":
    with connect() as conn:
        out = saran_stok(conn)
    if "--json" in sys.argv:
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        print(f"Model: {out['model']}  |  prediksi {out['horizon_hari']} hari ke depan\n")
        print(f"{'Barang':18s} {'Stok':>7s} {'Prediksi':>9s} {'Sisa(hr)':>9s} {'Saran beli':>11s}")
        for s in out["saran"]:
            sisa = "-" if s["hari_tersisa"] is None else s["hari_tersisa"]
            beli = f"{s['saran_beli']} {s['satuan_dasar']}"
            if "saran_beli_pack" in s:
                beli += f" (~{s['saran_beli_pack']})"
            print(f"{s['barang']:18s} {s['stok_sekarang']:7} {s['prediksi_terjual_7_hari']:9} {str(sisa):>9s} {beli:>11s}")