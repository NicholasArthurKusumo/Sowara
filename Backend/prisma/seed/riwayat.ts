export const TANPA_MEREK = 'Tanpa Merek';
export const PREFIKS_KELOMPOK = 'seed-';
export const JUMLAH_HARI = 14;

export type BarangSeed = {
   produkId: string;
   nama: string;
   satuan: string;
   hargaJual: number;
   hargaBeli: number;
   merek: string[];
};

export type BarisRiwayat = {
   nama: string;
   merek: string | null;
   jenis: 'terjual' | 'masuk';
   jumlah: number;
   hargaSatuan: number;
   total: number;
   kelompokId: string;
   tanggal: string;
   jam: number;
   menit: number;
};

export type StokMerekSeed = {
   nama: string;
   merek: string;
   awal: number;
   stok: number;
};

export type Riwayat = { baris: BarisRiwayat[]; stokMerek: StokMerekSeed[] };

const POKOK = new Set([
   'P-beras',
   'P-minyak-goreng',
   'P-gula-pasir',
   'P-telur-ayam-ras',
   'P-mie-instan',
   'P-kopi-sachet',
   'P-air-mineral',
   'P-teh-botol',
   'P-rokok',
]);

const JUMLAH_JUAL: Record<string, number[]> = {
   kg: [0.25, 0.5, 1, 1, 2],
   liter: [0.5, 1, 1, 2],
   butir: [2, 4, 6, 10],
   sachet: [1, 2, 3, 5],
   galon: [1, 1, 2],
   tabung: [1],
   bungkus: [1, 1, 2, 3],
   botol: [1, 1, 2, 3],
};

const mulberry32 = (benih: number) => {
   let a = benih;
   return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
   };
};

const geser = (tanggal: string, hari: number) => {
   const d = new Date(`${tanggal}T00:00:00Z`);
   d.setUTCDate(d.getUTCDate() + hari);
   return d.toISOString().slice(0, 10);
};

const hariMinggu = (tanggal: string) =>
   new Date(`${tanggal}T00:00:00Z`).getUTCDay();

const bobot = (barang: BarangSeed) =>
   (POKOK.has(barang.produkId) ? 4 : 1) / Math.sqrt(barang.hargaJual / 1000);

const jumlahBeli = (barang: BarangSeed, rand: () => number) => {
   const harga = barang.hargaBeli;
   const [dasar, rentang] =
      barang.satuan === 'kg' || barang.satuan === 'liter'
         ? [1, 3]
         : barang.satuan === 'butir'
           ? [6, 6]
           : harga < 2500
             ? [6, 6]
             : harga < 6000
               ? [3, 3]
               : harga < 15000
                 ? [1, 2]
                 : [1, 1];
   return dasar + Math.floor(rand() * rentang);
};

const pilihBerbobot = <T>(daftar: T[], berat: number[], rand: () => number) => {
   const jumlah = berat.reduce((a, b) => a + b, 0);
   let sisa = rand() * jumlah;
   for (let i = 0; i < daftar.length; i += 1) {
      sisa -= berat[i];
      if (sisa <= 0) return daftar[i];
   }
   return daftar[daftar.length - 1];
};

const kunci = (nama: string, merek: string) => `${nama}\u0000${merek}`;

export const bangunRiwayat = (
   katalog: BarangSeed[],
   hariIni: string,
   menitSekarang: number,
): Riwayat => {
   const rand = mulberry32(2026);
   const baris: BarisRiwayat[] = [];
   const beratBarang = katalog.map(bobot);
   const rendah = new Set(
      katalog.filter((_, i) => i % 9 === 4).map((b) => b.produkId),
   );

   const jual = (
      barang: BarangSeed,
      merek: string,
      kelompokId: string,
      tanggal: string,
      jam: number,
      menit: number,
   ) => {
      const pilihan = JUMLAH_JUAL[barang.satuan] ?? [1, 1, 2];
      const jumlah = pilihan[Math.floor(rand() * pilihan.length)];
      baris.push({
         nama: barang.nama,
         merek: merek === TANPA_MEREK ? null : merek,
         jenis: 'terjual',
         jumlah,
         hargaSatuan: barang.hargaJual,
         total: Math.round(jumlah * barang.hargaJual),
         kelompokId,
         tanggal,
         jam,
         menit,
      });
   };

   for (let hari = JUMLAH_HARI - 1; hari >= 0; hari -= 1) {
      const tanggal = geser(hariIni, -hari);
      const akhirPekan = [0, 6].includes(hariMinggu(tanggal));
      const tren = 1 + (JUMLAH_HARI - 1 - hari) * 0.012;
      const banyak = Math.round(
         (14 + rand() * 8) * (akhirPekan ? 1.3 : 1) * tren,
      );

      for (let n = 1; n <= banyak; n += 1) {
         const puncak = rand() < 0.55;
         const jam = puncak
            ? pilihBerbobot([7, 8, 17, 18, 19], [3, 2, 3, 3, 2], rand)
            : 9 + Math.floor(rand() * 8);
         const menit = Math.floor(rand() * 60);
         if (hari === 0 && jam * 60 + menit > menitSekarang) continue;

         const kelompokId = `${PREFIKS_KELOMPOK}${tanggal.replaceAll('-', '')}-${n}`;
         const isi = 1 + Math.floor(rand() * 3);
         const dipakai = new Set<string>();
         for (let k = 0; k < isi; k += 1) {
            const barang = pilihBerbobot(katalog, beratBarang, rand);
            if (dipakai.has(barang.produkId)) continue;
            dipakai.add(barang.produkId);
            const merek = pilihBerbobot(
               barang.merek,
               barang.merek.map((_, i) => 1 / (i + 1)),
               rand,
            );
            jual(barang, merek, kelompokId, tanggal, jam, menit);
         }
      }
   }

   let urutan = 0;
   for (const barang of katalog) {
      for (const merek of barang.merek) {
         const hari = urutan % JUMLAH_HARI;
         const tanggal = geser(hariIni, -(JUMLAH_HARI - 1 - hari));
         urutan += 1;
         const kecil = rendah.has(barang.produkId);
         const jumlah = kecil ? 1 + Math.floor(rand() * 2) : jumlahBeli(barang, rand);
         baris.push({
            nama: barang.nama,
            merek: merek === TANPA_MEREK ? null : merek,
            jenis: 'masuk',
            jumlah,
            hargaSatuan: barang.hargaBeli,
            total: Math.round(jumlah * barang.hargaBeli),
            kelompokId: `${PREFIKS_KELOMPOK}${tanggal.replaceAll('-', '')}-b${1 + (urutan % 6)}`,
            tanggal,
            jam: 6,
            menit: 30 + (urutan % 25),
         });
      }
   }

   baris.sort(
      (a, b) =>
         a.tanggal.localeCompare(b.tanggal) ||
         a.jam - b.jam ||
         a.menit - b.menit ||
         a.kelompokId.localeCompare(b.kelompokId),
   );

   const bersih = new Map<string, number>();
   const terendah = new Map<string, number>();
   for (const b of baris) {
      const k = kunci(b.nama, b.merek ?? TANPA_MEREK);
      const nilai = (bersih.get(k) ?? 0) + (b.jenis === 'masuk' ? b.jumlah : -b.jumlah);
      bersih.set(k, nilai);
      terendah.set(k, Math.min(terendah.get(k) ?? 0, nilai));
   }

   const bulat = (angka: number) => Math.round(angka * 1000) / 1000;
   const stokMerek: StokMerekSeed[] = [];
   for (const barang of katalog) {
      const kecil = rendah.has(barang.produkId);
      for (const merek of barang.merek) {
         const k = kunci(barang.nama, merek);
         const net = bersih.get(k) ?? 0;
         const target = kecil
            ? 1 + Math.floor(rand() * 3)
            : 8 + Math.floor(rand() * 33);
         const awal = bulat(Math.max(0, target - net, -(terendah.get(k) ?? 0)));
         stokMerek.push({ nama: barang.nama, merek, awal, stok: bulat(awal + net) });
      }
   }

   return { baris, stokMerek };
};
