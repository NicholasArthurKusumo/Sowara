-- Sowara: skema database (PostgreSQL 14+). Aman dijalankan berulang.
-- Waktu disimpan sebagai jam WIB (TIMESTAMP tanpa zona), jadi waktu::date = tanggal lokal warung.

CREATE TABLE IF NOT EXISTS barang (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nama         TEXT NOT NULL,
  satuan_dasar TEXT NOT NULL DEFAULT 'bungkus',
  harga_jual   INTEGER NOT NULL DEFAULT 0 CHECK (harga_jual >= 0),   -- rupiah per satuan dasar
  dibuat_pada  TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')
);
-- nama unik tanpa peduli huruf besar/kecil
CREATE UNIQUE INDEX IF NOT EXISTS uq_barang_nama ON barang (lower(nama));

-- Isi dus/renceng/pak per barang (contoh: indomie goreng, dus, 40)
CREATE TABLE IF NOT EXISTS konversi_satuan (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barang_id BIGINT NOT NULL REFERENCES barang(id) ON DELETE CASCADE,
  satuan    TEXT NOT NULL,
  isi       NUMERIC(12,3) NOT NULL CHECK (isi > 0),
  UNIQUE (barang_id, satuan)
);

-- Riwayat harga (diisi otomatis oleh trigger di bawah)
CREATE TABLE IF NOT EXISTS riwayat_harga (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barang_id     BIGINT NOT NULL REFERENCES barang(id) ON DELETE CASCADE,
  harga         INTEGER NOT NULL,
  berlaku_sejak TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')
);

-- Semua kejadian stok. JANGAN hapus baris: batal = status 'dibatalkan'.
CREATE TABLE IF NOT EXISTS transaksi (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barang_id    BIGINT NOT NULL REFERENCES barang(id),
  jenis        TEXT NOT NULL CHECK (jenis IN ('terjual','masuk','habis')),
  jumlah_asli  NUMERIC(12,3) NOT NULL CHECK (jumlah_asli >= 0),    -- sesuai ucapan (misal 1 dus)
  satuan       TEXT NOT NULL,                                      -- satuan ucapan
  jumlah_dasar NUMERIC(12,3) NOT NULL CHECK (jumlah_dasar >= 0),   -- sudah dikonversi (misal 40 bungkus)
  harga_satuan INTEGER NOT NULL DEFAULT 0,                         -- per satuan dasar, disalin saat transaksi
  total        BIGINT NOT NULL DEFAULT 0,                          -- jumlah_dasar * harga_satuan (bonus tidak dihitung)
  bonus        NUMERIC(12,3) NOT NULL DEFAULT 0,                   -- barang gratis (satuan dasar)
  status       TEXT NOT NULL DEFAULT 'tersimpan' CHECK (status IN ('tersimpan','dibatalkan')),
  catatan      TEXT NOT NULL DEFAULT '',
  waktu        TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')
);
CREATE INDEX IF NOT EXISTS idx_transaksi_waktu  ON transaksi (waktu);
CREATE INDEX IF NOT EXISTS idx_transaksi_barang ON transaksi (barang_id, jenis, status);

-- Catat harga awal & setiap perubahan harga_jual
CREATE OR REPLACE FUNCTION fn_catat_harga() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.harga_jual IS DISTINCT FROM OLD.harga_jual THEN
    INSERT INTO riwayat_harga (barang_id, harga) VALUES (NEW.id, NEW.harga_jual);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_harga ON barang;
CREATE TRIGGER trg_harga AFTER INSERT OR UPDATE OF harga_jual ON barang
FOR EACH ROW EXECUTE FUNCTION fn_catat_harga();

-- Stok sekarang = masuk - terjual - bonus - habis (hanya yang 'tersimpan').
-- Dihitung dari transaksi, jadi tidak pernah tidak sinkron.
CREATE OR REPLACE VIEW v_stok AS
SELECT b.id AS barang_id, b.nama, b.satuan_dasar,
       COALESCE(SUM(CASE WHEN t.status = 'tersimpan' THEN
         CASE t.jenis
           WHEN 'masuk'   THEN  t.jumlah_dasar
           WHEN 'terjual' THEN -(t.jumlah_dasar + t.bonus)
           WHEN 'habis'   THEN -t.jumlah_dasar
         END
       END), 0) AS stok
FROM barang b
LEFT JOIN transaksi t ON t.barang_id = b.id
GROUP BY b.id;