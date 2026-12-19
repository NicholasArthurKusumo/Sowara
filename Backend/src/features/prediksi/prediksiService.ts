import { prisma } from '@/config/prisma.js';
import { hariWib, DAY_MS } from '@/features/prediksi/hari.js';
import { HORIZON_DAYS, saranStok } from '@/features/prediksi/forecast.js';

const RIWAYAT_HARI = 120;
const MIN_HARI_ADA_DATA = 14;

export type Sumber = 'app' | 'simulasi';

export const getPrediksi = async (sumber?: Sumber) => {
   // Hari ini belum selesai, jadi riwayat berakhir di KEMARIN (WIB).
   const kemarin = hariWib(new Date()) - 1;
   const hariPertama = kemarin - RIWAYAT_HARI + 1;
   const sejak = new Date(hariPertama * DAY_MS - 7 * 3_600_000);

   const [daftarBarang, transaksi, daftarStok] = await Promise.all([
      prisma.barang.findMany({ orderBy: { nama: 'asc' } }),
      prisma.transaksi.findMany({
         where: {
            jenis: 'terjual',
            status: 'tersimpan',
            waktu: { gte: sejak },
            ...(sumber ? { sumber } : {}),
         },
         select: { barangId: true, jumlahDasar: true, waktu: true },
      }),
      prisma.stokBarang.findMany(),
   ]);

   const stokPerBarang = new Map<number, number>();
   for (const s of daftarStok) stokPerBarang.set(s.barangId, Number(s.stok));

   const perBarang = new Map<number, number[]>();
   for (const b of daftarBarang) perBarang.set(b.id, new Array(RIWAYAT_HARI).fill(0));
   for (const t of transaksi) {
      if (t.barangId === null) continue;
      const i = hariWib(t.waktu) - hariPertama;
      const seri = perBarang.get(t.barangId);
      if (seri && i >= 0 && i < RIWAYAT_HARI) seri[i] += Number(t.jumlahDasar);
   }

   return {
      dibuatPada: new Date().toISOString(),
      horizonHari: HORIZON_DAYS,
      riwayatHari: RIWAYAT_HARI,
      barang: daftarBarang.map((b) => {
         const history = perBarang.get(b.id) ?? [];
         const hariAdaData = history.filter((v) => v > 0).length;
         const stok = stokPerBarang.get(b.id) ?? 0;
         const saran = saranStok(history, stok);
         return {
            barangId: b.id,
            nama: b.nama,
            satuan: b.satuanDasar,
            stok,
            rataHarian: Math.round((saran.kebutuhan / HORIZON_DAYS) * 10) / 10,
            dataKurang: hariAdaData < MIN_HARI_ADA_DATA,
            ...saran,
         };
      }),
   };
};