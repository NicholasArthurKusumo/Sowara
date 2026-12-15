CREATE TYPE "JenisTransaksi" AS ENUM ('terjual', 'masuk', 'habis', 'ubah_jumlah', 'batal');

CREATE TYPE "StatusTransaksi" AS ENUM ('belum_dikonfirmasi', 'tersimpan', 'dibatalkan');

CREATE TABLE "barang" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "satuan_dasar" TEXT NOT NULL DEFAULT 'bungkus',
    "harga_jual" INTEGER NOT NULL DEFAULT 0,
    "dibuat_pada" TIMESTAMP(6) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),

    CONSTRAINT "barang_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "konversi_satuan" (
    "id" SERIAL NOT NULL,
    "barang_id" INTEGER NOT NULL,
    "satuan" TEXT NOT NULL,
    "isi" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "konversi_satuan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "riwayat_harga" (
    "id" SERIAL NOT NULL,
    "barang_id" INTEGER NOT NULL,
    "harga" INTEGER NOT NULL,
    "berlaku_sejak" TIMESTAMP(6) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),

    CONSTRAINT "riwayat_harga_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "transaksi" (
    "id" SERIAL NOT NULL,
    "barang_id" INTEGER,
    "barang_mentah" TEXT,
    "jenis" "JenisTransaksi" NOT NULL,
    "jumlah_asli" DECIMAL(12,3),
    "satuan" TEXT,
    "jumlah_dasar" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "harga_satuan" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "bonus" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "target" TEXT,
    "status" "StatusTransaksi" NOT NULL DEFAULT 'tersimpan',
    "catatan" TEXT NOT NULL DEFAULT '',
    "alasan_perhatian" TEXT,
    "tanggal" DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
    "waktu" TIMESTAMP(6) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),

    CONSTRAINT "transaksi_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "konversi_satuan_barang_id_satuan_key" ON "konversi_satuan"("barang_id", "satuan");

CREATE INDEX "idx_transaksi_waktu" ON "transaksi"("waktu");

CREATE INDEX "idx_transaksi_barang" ON "transaksi"("barang_id", "jenis", "status");

CREATE INDEX "idx_transaksi_status" ON "transaksi"("status", "tanggal");

ALTER TABLE "konversi_satuan" ADD CONSTRAINT "konversi_satuan_barang_id_fkey" FOREIGN KEY ("barang_id") REFERENCES "barang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "riwayat_harga" ADD CONSTRAINT "riwayat_harga_barang_id_fkey" FOREIGN KEY ("barang_id") REFERENCES "barang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_barang_id_fkey" FOREIGN KEY ("barang_id") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "uq_barang_nama" ON "barang" (lower("nama"));

ALTER TABLE "barang" ADD CONSTRAINT "barang_harga_jual_check" CHECK ("harga_jual" >= 0);
ALTER TABLE "konversi_satuan" ADD CONSTRAINT "konversi_satuan_isi_check" CHECK ("isi" > 0);
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_jumlah_asli_check" CHECK ("jumlah_asli" >= 0);
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_jumlah_dasar_check" CHECK ("jenis" = 'ubah_jumlah' OR "jumlah_dasar" >= 0);
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_tersimpan_check" CHECK ("status" <> 'tersimpan' OR ("barang_id" IS NOT NULL AND "jumlah_asli" IS NOT NULL AND "satuan" IS NOT NULL));

CREATE FUNCTION fn_catat_harga() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.harga_jual IS DISTINCT FROM OLD.harga_jual THEN
    INSERT INTO riwayat_harga (barang_id, harga) VALUES (NEW.id, NEW.harga_jual);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_harga AFTER INSERT OR UPDATE OF harga_jual ON "barang"
FOR EACH ROW EXECUTE FUNCTION fn_catat_harga();

CREATE VIEW v_stok AS
SELECT b.id AS barang_id, b.nama, b.satuan_dasar,
       COALESCE(SUM(CASE WHEN t.status = 'tersimpan' THEN
         CASE t.jenis
           WHEN 'masuk'       THEN  t.jumlah_dasar
           WHEN 'terjual'     THEN -(t.jumlah_dasar + t.bonus)
           WHEN 'habis'       THEN -t.jumlah_dasar
           WHEN 'ubah_jumlah' THEN  t.jumlah_dasar
         END
       END), 0) AS stok
FROM barang b
LEFT JOIN transaksi t ON t.barang_id = b.id
GROUP BY b.id;
