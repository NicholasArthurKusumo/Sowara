// Data penjualan simulasi (deterministik). Pola mingguan DIBUAT di sini (akhir pekan lebih ramai),
// jadi hasil evaluasi di data ini hanya membuktikan kode berjalan, bukan akurasi di warung asli.
import { hariDalamMinggu, hariWib } from './hari.js';

export type SimItem = {
   nama: string;
   satuanDasar: string;
   hargaJual: number;
   base: number; // rata-rata penjualan per hari
   isiDus: number | null;
};

export const SIM_ITEMS: SimItem[] = [
   { nama: 'indomie goreng', satuanDasar: 'bungkus', hargaJual: 3500, base: 12, isiDus: 40 },
   { nama: 'aqua 600ml', satuanDasar: 'botol', hargaJual: 4000, base: 15, isiDus: 24 },
   { nama: 'teh botol', satuanDasar: 'botol', hargaJual: 5000, base: 8, isiDus: 24 },
   { nama: 'kapal api sachet', satuanDasar: 'sachet', hargaJual: 2000, base: 10, isiDus: null },
   { nama: 'telur', satuanDasar: 'butir', hargaJual: 2500, base: 20, isiDus: null },
];

// Pengali per hari (indeks 0 = Minggu).
const PENGALI_MINGGU = [1.35, 0.85, 0.9, 0.95, 1.0, 1.15, 1.4];

const mulberry32 = (seed: number) => () => {
   seed |= 0;
   seed = (seed + 0x6d2b79f5) | 0;
   let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
   t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
   return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const gauss = (rand: () => number) =>
   Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

export type SimSeries = SimItem & { stok: number; hariPertama: number; series: number[] };

// `days` hari terakhir sampai KEMARIN (WIB). series[0] = hariPertama.
export const simulateAll = (days = 120, now = new Date()): SimSeries[] => {
   const kemarin = hariWib(now) - 1;
   const hariPertama = kemarin - days + 1;
   return SIM_ITEMS.map((item, idx) => {
      const rand = mulberry32(1000 + idx);
      const series = Array.from({ length: days }, (_, i) => {
         const mult = PENGALI_MINGGU[hariDalamMinggu(hariPertama + i)];
         return Math.max(0, Math.round(item.base * mult * (1 + 0.25 * gauss(rand))));
      });
      return { ...item, stok: Math.round(item.base * 3), hariPertama, series };
   });
};
