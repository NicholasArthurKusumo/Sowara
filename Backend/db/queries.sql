-- Query laporan (PostgreSQL). Parameter: $1 = tanggal awal, $2 = tanggal akhir ('YYYY-MM-DD').
-- Preset periode (dihitung di app/backend, tanggal WIB):
--   hari ini  : $1 = $2 = today
--   7 hari    : $1 = today - 6 hari
--   bulan ini : $1 = tanggal 1 bulan ini

-- 1) Tabel penjualan (satu baris per transaksi terjual)
SELECT t.waktu::date AS tanggal, b.nama AS barang, t.jumlah_asli AS jumlah,
       t.satuan, t.harga_satuan, t.total
FROM transaksi t JOIN barang b ON b.id = t.barang_id
WHERE t.jenis = 'terjual' AND t.status = 'tersimpan'
  AND t.waktu::date BETWEEN $1::date AND $2::date
ORDER BY t.waktu;

-- 2) Ringkasan per barang (terlaris di atas)
SELECT b.nama AS barang, SUM(t.jumlah_dasar) AS jumlah_terjual,
       b.satuan_dasar, SUM(t.total) AS total
FROM transaksi t JOIN barang b ON b.id = t.barang_id
WHERE t.jenis = 'terjual' AND t.status = 'tersimpan'
  AND t.waktu::date BETWEEN $1::date AND $2::date
GROUP BY b.id ORDER BY jumlah_terjual DESC;

-- 3) Baris total
SELECT COALESCE(SUM(total), 0) AS total_penjualan
FROM transaksi
WHERE jenis = 'terjual' AND status = 'tersimpan'
  AND waktu::date BETWEEN $1::date AND $2::date;