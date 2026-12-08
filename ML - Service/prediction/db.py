import os
from pathlib import Path

import psycopg2
from psycopg2.extras import RealDictCursor

ROOT = Path(__file__).resolve().parents[2]          # root repo
SCHEMA_PATH = ROOT / "Backend" / "db" / "schema.sql"
DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/sowara")


def connect():
    return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)


def init_db(reset=False):
    """Buat tabel dari schema.sql. reset=True menghapus tabel lama dulu."""
    conn = connect()
    with conn.cursor() as cur:
        if reset:
            cur.execute("""DROP VIEW IF EXISTS v_stok;
                           DROP TABLE IF EXISTS transaksi, riwayat_harga,
                                                konversi_satuan, barang CASCADE;""")
        cur.execute(SCHEMA_PATH.read_text(encoding="utf-8"))
    conn.commit()
    return conn