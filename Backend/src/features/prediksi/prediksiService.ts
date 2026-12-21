import { prisma } from '@/config/prisma.js';
import { hariWib, DAY_MS } from '@/features/prediksi/hari.js';
import { HORIZON_DAYS, saranStok } from '@/features/prediksi/forecast.js';

const RIWAYAT_HARI = 120;
const MIN_HARI_ADA_DATA = 7;

export type Sumber = 'app' | 'simulasi';

const bulat = (x: number) => Math.round(x * 1000) / 1000;

// `sumber` diterima tapi diabaikan: tabel transaksi tidak punya kolom itu.
export const getPrediksi = async (_sumber?: Sumber) => {
   // Hari ini belum selesai, jadi riwayat berakhir di KEMARIN (WIB).
   const kemarin = hariWib(new Date()) - 1;
   const batasAwal = kemarin - RIWAYAT_HARI + 1;

   const [daftarBarang, transaksi, daftarStok] = await Promise.all([
      prisma.barang.findMany({ orderBy: { nama: 'asc' } }),
      prisma.transaksi.findMany({
         where: {
            jenis: 'terjual',
            status: 'tersimpan',
            tanggal: {
               gte: new Date(batasAwal * DAY_MS),
               lte: new Date(kemarin * DAY_MS),
            },
         },
         select: { barangId: true, jumlahDasar: true, tanggal: true },
      }),
      prisma.stokBarang.findMany(),
   ]);

   // Riwayat dimulai dari penjualan pertama, supaya hari kosong sebelumnya tidak ikut dirata-rata.
   const hariPertama = transaksi.reduce(
      (min, t) => Math.min(min, t.tanggal.getTime() / DAY_MS),
      kemarin + 1,
   );
   const panjang = kemarin - hariPertama + 1;

   const stokPerBarang = new Map(daftarStok.map((s) => [s.barangId, Number(s.stok)]));
   const perBarang = new Map<number, number[]>(
      daftarBarang.map((b) => [b.id, new Array<number>(panjang).fill(0)]),
   );
   for (const t of transaksi) {
      if (t.barangId === null) continue;
      const seri = perBarang.get(t.barangId);
      const i = t.tanggal.getTime() / DAY_MS - hariPertama;
      if (seri) seri[i] += Number(t.jumlahDasar);
   }

   return {
      horizonHari: HORIZON_DAYS,
      barang: daftarBarang.map((b) => {
         const history = perBarang.get(b.id) ?? [];
         const stok = stokPerBarang.get(b.id) ?? 0;
         const saran = saranStok(history, stok);
         return {
            barangId: b.id,
            nama: b.nama,
            satuan: b.satuanDasar,
            stok,
            kebutuhan: saran.kebutuhan,
            saranBeli: bulat(saran.saranBeli),
            hariTersisa: saran.hariTersisa,
            dataKurang: history.filter((v) => v > 0).length < MIN_HARI_ADA_DATA,
         };
      }),
   };
};