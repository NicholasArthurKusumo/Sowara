const AMBANG = 0.8;
const SELISIH_MINIMUM = 0.1;

export type Kandidat<T> = { barang: T; nama: string[] };

export type HasilCocok<T> =
   | { status: 'cocok'; barang: T }
   | { status: 'ambigu'; barang: [T, T] }
   | { status: 'tidak_ada' };

const rapikan = (teks: string) =>
   teks
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();

export const jarakLevenshtein = (a: string, b: string) => {
   let sebelum = Array.from({ length: b.length + 1 }, (_, i) => i);

   for (let i = 1; i <= a.length; i++) {
      const sekarang = [i];
      for (let j = 1; j <= b.length; j++) {
         sekarang[j] = Math.min(
            sebelum[j] + 1,
            sekarang[j - 1] + 1,
            sebelum[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
         );
      }
      sebelum = sekarang;
   }

   return sebelum[b.length];
};

const angka = (teks: string) => (teks.match(/\d+/g) ?? []).join(',');

const kemiripan = (a: string, b: string) => {
   if (a === b) return 1;
   if (angka(a) !== angka(b)) return 0;
   return 1 - jarakLevenshtein(a, b) / Math.max(a.length, b.length);
};

export const cocokkanNama = <T>(
   nama: string,
   kandidat: Kandidat<T>[],
): HasilCocok<T> => {
   const dicari = rapikan(nama);
   if (!dicari) return { status: 'tidak_ada' };

   const [pertama, kedua] = kandidat
      .map((k) => ({
         barang: k.barang,
         skor: Math.max(0, ...k.nama.map((n) => kemiripan(dicari, rapikan(n)))),
      }))
      .sort((a, b) => b.skor - a.skor);

   if (!pertama || pertama.skor < AMBANG) return { status: 'tidak_ada' };

   if (kedua) {
      const berdekatan =
         pertama.skor === 1
            ? kedua.skor === 1
            : pertama.skor - kedua.skor < SELISIH_MINIMUM;
      if (berdekatan) {
         return { status: 'ambigu', barang: [pertama.barang, kedua.barang] };
      }
   }

   return { status: 'cocok', barang: pertama.barang };
};

export const cocokkanKata = <T extends { nama: string }>(
   nama: string,
   daftar: T[],
): T[] => {
   const kata = rapikan(nama).split(' ').filter(Boolean);
   if (!kata.length) return [];

   return daftar.filter((barang) => {
      const milik = new Set(rapikan(barang.nama).split(' '));
      return kata.every((k) => milik.has(k));
   });
};
