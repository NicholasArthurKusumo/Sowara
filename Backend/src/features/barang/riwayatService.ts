import { barangRepository } from '@/features/barang/barangRepository.js';
import type { RENTANG_RIWAYAT } from '@/features/barang/barangSchema.js';
import { AppError } from '@/utils/appError.js';
import { keTanggal, tanggalWib } from '@/utils/waktu.js';

export type Rentang = (typeof RENTANG_RIWAYAT)[number];

export type BarisRiwayat = {
   tanggal: string;
   jenis: string;
   jumlah: number;
   total: number | null;
};

const JENIS = ['terjual', 'masuk', 'habis', 'penyesuaian'] as const;
const HARI_MS = 24 * 60 * 60 * 1000;
const PANJANG: Record<Rentang, number> = { hari: 1, minggu: 7, bulan: 28 };

export const geserTanggal = (tanggal: string, selisih: number) =>
   new Date(keTanggal(tanggal).getTime() + selisih * HARI_MS)
      .toISOString()
      .slice(0, 10);

const kosong = () => ({ terjual: 0, masuk: 0, habis: 0, penyesuaian: 0 });

const bulatkan = (angka: number) => Math.round(angka * 1000) / 1000;

export const susunRiwayat = (
   rentang: Rentang,
   baris: BarisRiwayat[],
   hariIni: string,
) => {
   const awal = geserTanggal(hariIni, -(PANJANG[rentang] - 1));
   const jumlah = kosong();
   const kejadian = kosong();
   let pembelian = 0;
   let penjualan = 0;

   const ukuranTitik = rentang === 'bulan' ? 7 : 1;
   const banyakTitik = rentang === 'hari' ? 0 : PANJANG[rentang] / ukuranTitik;
   const titik = Array.from({ length: banyakTitik }, (_, i) => ({
      mulai: geserTanggal(awal, i * ukuranTitik),
      akhir: geserTanggal(awal, i * ukuranTitik + ukuranTitik - 1),
      masuk: 0,
      terjual: 0,
   }));

   for (const b of baris) {
      if (b.tanggal < awal || b.tanggal > hariIni) continue;
      if (!(JENIS as readonly string[]).includes(b.jenis)) continue;
      const jenis = b.jenis as (typeof JENIS)[number];
      jumlah[jenis] += b.jumlah;
      kejadian[jenis] += 1;
      if (jenis === 'terjual') penjualan += b.total ?? 0;
      if (jenis === 'masuk') pembelian += b.total ?? 0;
      const i = Math.floor(
         (keTanggal(b.tanggal).getTime() - keTanggal(awal).getTime()) /
            HARI_MS /
            ukuranTitik,
      );
      const bucket = titik[i];
      if (bucket && (jenis === 'masuk' || jenis === 'terjual')) {
         bucket[jenis] += b.jumlah;
      }
   }

   return {
      rentang,
      dari: awal,
      sampai: hariIni,
      jumlah: {
         terjual: bulatkan(jumlah.terjual),
         masuk: bulatkan(jumlah.masuk),
         habis: bulatkan(jumlah.habis),
         penyesuaian: bulatkan(jumlah.penyesuaian),
      },
      kejadian,
      pembelian,
      penjualan,
      titik: titik.map((t) => ({
         ...t,
         masuk: bulatkan(t.masuk),
         terjual: bulatkan(t.terjual),
      })),
   };
};

export const riwayatBarang = async (id: number, rentang: Rentang) => {
   if (!(await barangRepository.cari(id))) {
      throw new AppError('Barang tidak ditemukan', 404);
   }
   const hariIni = tanggalWib();
   const awal = geserTanggal(hariIni, -(PANJANG[rentang] - 1));
   const baris = await barangRepository.transaksiRentang(
      id,
      keTanggal(awal),
      keTanggal(hariIni),
   );
   return susunRiwayat(
      rentang,
      baris.map((b) => ({
         tanggal: b.tanggal.toISOString().slice(0, 10),
         jenis: b.jenis,
         jumlah: Math.abs(Number(b.jumlahDasar)),
         total: b.total,
      })),
      hariIni,
   );
};
