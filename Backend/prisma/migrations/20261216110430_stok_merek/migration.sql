-- AlterTable
ALTER TABLE "barang" ALTER COLUMN "dibuat_pada" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

-- AlterTable
ALTER TABLE "riwayat_harga" ALTER COLUMN "berlaku_sejak" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

-- AlterTable
ALTER TABLE "transaksi" ALTER COLUMN "tanggal" SET DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
ALTER COLUMN "waktu" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

ALTER TABLE "transaksi" DROP CONSTRAINT "transaksi_jumlah_asli_check";
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_jumlah_asli_check"
  CHECK ("jenis" = 'penyesuaian' OR "jumlah_asli" >= 0);

ALTER TABLE "transaksi" DROP CONSTRAINT "transaksi_jumlah_dasar_check";
ALTER TABLE "transaksi" ADD CONSTRAINT "transaksi_jumlah_dasar_check"
  CHECK ("jenis" IN ('ubah_jumlah','penyesuaian') OR "jumlah_dasar" >= 0);

CREATE OR REPLACE VIEW v_stok AS
SELECT b.id AS barang_id, b.nama, b.satuan_dasar,
       COALESCE(SUM(CASE WHEN t.status = 'tersimpan' THEN
         CASE t.jenis
           WHEN 'masuk'       THEN  t.jumlah_dasar
           WHEN 'terjual'     THEN -(t.jumlah_dasar + t.bonus)
           
           WHEN 'habis'       THEN -t.jumlah_dasar
           WHEN 'ubah_jumlah' THEN  t.jumlah_dasar
           WHEN 'penyesuaian' THEN  t.jumlah_dasar
         END
       END), 0) AS stok
FROM barang b
LEFT JOIN transaksi t ON t.barang_id = b.id
GROUP BY b.id;