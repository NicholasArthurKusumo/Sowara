import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { ekstraksiRepository } from '@/features/ekstraksi/ekstraksiRepository.js';
import { ekstrakTransaksi } from '@/features/ekstraksi/ekstraksiService.js';
import {
   bandingkanNama,
   jumlahSelisih,
} from '../prisma/seed/perbandingan.ts';
import {
   bangunRiwayat,
   JUMLAH_HARI,
   PREFIKS_KELOMPOK,
   TANPA_MEREK,
   type BarangSeed,
} from '../prisma/seed/riwayat.ts';
import { bangunKatalog } from '../prisma/seed/buatKatalog.mjs';

const KATALOG: BarangSeed[] = JSON.parse(
   readFileSync(
      new URL('../prisma/seed/katalog.generated.json', import.meta.url),
      'utf8',
   ),
);
const HARI_INI = '2026-12-21';
const SIANG = 12 * 60;

describe('bangunKatalog', () => {
   it('menolak produk tanpa harga dan harga tanpa produk', () => {
      const katalog = [{ produkId: 'P-a', nama: 'A', satuan: 'kg', merek: [] }];
      assert.throws(() => bangunKatalog(katalog, {}), /Harga belum ada/);
      assert.throws(
         () =>
            bangunKatalog(katalog, {
               'P-a': { jual: 1, beli: 1 },
               'P-b': { jual: 1, beli: 1 },
            }),
         /di luar katalog/,
      );
   });

   it('memakai nama, satuan, dan merek dari katalog; tanpa merek jadi Tanpa Merek', () => {
      const katalog = [
         {
            produkId: 'P-a',
            nama: 'Barang Uji',
            satuan: 'kg',
            merek: [{ nama: 'Satu' }, { nama: 'Dua' }],
         },
         { produkId: 'P-b', nama: 'Kosong', satuan: 'butir', merek: [] },
      ];
      const hasil = bangunKatalog(katalog, {
         'P-a': { jual: 10, beli: 8 },
         'P-b': { jual: 5, beli: 4 },
      });
      assert.deepEqual(hasil[0], {
         produkId: 'P-a',
         nama: 'Barang Uji',
         satuan: 'kg',
         hargaJual: 10,
         hargaBeli: 8,
         merek: ['Satu', 'Dua'],
      });
      assert.deepEqual(hasil[1].merek, [TANPA_MEREK]);
   });

   it('katalog yang dihasilkan berisi 56 barang dengan harga jual di atas harga beli', () => {
      assert.equal(KATALOG.length, 56);
      for (const b of KATALOG) {
         assert.ok(b.hargaBeli > 0 && b.hargaJual > b.hargaBeli, b.nama);
         assert.ok(b.merek.length >= 1, b.nama);
      }
   });
});

describe('bangunRiwayat', () => {
   const riwayat = bangunRiwayat(KATALOG, HARI_INI, SIANG);

   it('deterministik untuk masukan yang sama', () => {
      assert.deepEqual(bangunRiwayat(KATALOG, HARI_INI, SIANG), riwayat);
   });

   it('mencakup 14 hari dengan penjualan dan pembelian', () => {
      const hari = new Set(riwayat.baris.map((b) => b.tanggal));
      assert.equal(hari.size, JUMLAH_HARI);
      const penjualan = new Set(
         riwayat.baris.filter((b) => b.jenis === 'terjual').map((b) => b.tanggal),
      );
      assert.equal(penjualan.size, JUMLAH_HARI);
      assert.ok(riwayat.baris.some((b) => b.jenis === 'masuk'));
      assert.ok(
         Math.min(...[...hari].map((d) => Date.parse(d))) >=
            Date.parse('2026-12-08'),
      );
   });

   it('semua baris punya kelompokId seed, total sesuai, dan variasi antar hari', () => {
      for (const b of riwayat.baris) {
         assert.ok(b.kelompokId.startsWith(PREFIKS_KELOMPOK));
         assert.equal(b.total, Math.round(b.jumlah * b.hargaSatuan));
      }
      const kelompok = new Map<string, number>();
      for (const b of riwayat.baris) {
         kelompok.set(b.kelompokId, (kelompok.get(b.kelompokId) ?? 0) + 1);
      }
      assert.ok([...kelompok.values()].some((n) => n > 1));
      const harian = new Map<string, number>();
      for (const b of riwayat.baris.filter((x) => x.jenis === 'terjual')) {
         harian.set(b.tanggal, (harian.get(b.tanggal) ?? 0) + b.total);
      }
      assert.ok(new Set(harian.values()).size > 10);
   });

   it('harga jual dan beli mengikuti katalog', () => {
      const peta = new Map(KATALOG.map((b) => [b.nama, b]));
      for (const b of riwayat.baris) {
         const barang = peta.get(b.nama)!;
         assert.equal(
            b.hargaSatuan,
            b.jenis === 'terjual' ? barang.hargaJual : barang.hargaBeli,
         );
      }
   });

   it('setiap merek tercatat di minimal satu transaksi terkonfirmasi', () => {
      const dipakai = new Set(
         riwayat.baris.map((b) => `${b.nama}|${b.merek ?? TANPA_MEREK}`),
      );
      for (const barang of KATALOG) {
         for (const merek of barang.merek) {
            assert.ok(dipakai.has(`${barang.nama}|${merek}`), `${barang.nama} / ${merek}`);
         }
      }
   });

   it('stok merek selalu positif, ada yang rendah, dan stok berjalan tidak pernah negatif', () => {
      assert.equal(
         riwayat.stokMerek.length,
         KATALOG.reduce((n, b) => n + b.merek.length, 0),
      );
      for (const s of riwayat.stokMerek) {
         assert.ok(s.stok > 0, `${s.nama} / ${s.merek}`);
      }
      assert.ok(riwayat.stokMerek.filter((s) => s.stok <= 4).length >= 3);

      const berjalan = new Map(
         riwayat.stokMerek.map((s) => [`${s.nama}|${s.merek}`, s.awal]),
      );
      for (const b of riwayat.baris) {
         const k = `${b.nama}|${b.merek ?? TANPA_MEREK}`;
         const nilai =
            (berjalan.get(k) ?? 0) + (b.jenis === 'masuk' ? b.jumlah : -b.jumlah);
         assert.ok(nilai >= -1e-9, k);
         berjalan.set(k, nilai);
      }
      for (const s of riwayat.stokMerek) {
         const akhir = berjalan.get(`${s.nama}|${s.merek}`) ?? 0;
         assert.ok(Math.abs(akhir - s.stok) < 1e-6);
      }
   });

   it('tidak membuat transaksi hari ini setelah jam sekarang', () => {
      const pagi = bangunRiwayat(KATALOG, HARI_INI, 9 * 60);
      const hariIni = pagi.baris.filter(
         (x) => x.tanggal === HARI_INI && x.jenis === 'terjual',
      );
      for (const b of hariIni) {
         assert.ok(b.jam * 60 + b.menit <= 9 * 60);
      }
   });
});

describe('bandingkanNama', () => {
   it('melaporkan hilang, lebih, dan salah nama', () => {
      const hasil = bandingkanNama(
         ['Beras', 'Gula pasir', 'Telur ayam ras'],
         ['beras', 'Gula pasir', 'telur'],
      );
      assert.deepEqual(hasil.hilang, ['Telur ayam ras']);
      assert.deepEqual(hasil.lebih, ['telur']);
      assert.deepEqual(hasil.salahNama, [{ katalog: 'Beras', db: 'beras' }]);
      assert.equal(jumlahSelisih(hasil), 3);
   });

   it('melaporkan nol bila sama persis', () => {
      const nama = KATALOG.map((b) => b.nama);
      assert.equal(jumlahSelisih(bandingkanNama(nama, [...nama].reverse())), 0);
   });
});

describe('kalimat demo terhadap katalog hasil seed', () => {
   const riwayat = bangunRiwayat(KATALOG, HARI_INI, SIANG);
   const barang = KATALOG.map((b, i) => ({
      id: i + 1,
      nama: b.nama,
      satuanDasar: b.satuan,
      stokMerek: [],
   }));
   const merek = [
      ...new Map(
         riwayat.baris.filter((b) => b.merek).map((b) => [`${b.nama}|${b.merek}`, b]),
      ).values(),
   ].map((b) => ({
      barangId: barang.find((x) => x.nama === b.nama)!.id,
      merekNama: b.merek,
   }));

   beforeEach(() => {
      process.env.STT_API_KEY = 'kunci-uji';
      mock.method(ekstraksiRepository, 'daftarBarang', async () => barang);
      mock.method(ekstraksiRepository, 'daftarMerek', async () => merek);
   });

   afterEach(() => mock.restoreAll());

   const ekstrak = async (item: Record<string, unknown>) => {
      mock.method(
         globalThis,
         'fetch',
         async () =>
            new Response(
               JSON.stringify({
                  status: 'ok',
                  transaksi: [
                     {
                        jumlah: 1,
                        satuan: null,
                        jenis: 'terjual',
                        harga: null,
                        bonus: 0,
                        target: null,
                        catatan: '',
                        ...item,
                     },
                  ],
               }),
               { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
      );
      return (await ekstrakTransaksi('kalimat uji')).transaksi[0];
   };

   const katalogDari = (nama: string) => KATALOG.find((b) => b.nama === nama)!;

   it('"tulur dua laku" menjadi Telur ayam ras', async () => {
      const hasil = await ekstrak({ barang: 'tulur', jumlah: 2 });
      assert.equal(hasil.barangNama, 'Telur ayam ras');
      assert.ok(hasil.barangId);
      assert.ok(katalogDari(hasil.barangNama!).hargaJual > 0);
   });

   it('"gula laku seprapat kilo" menjadi Gula pasir', async () => {
      const hasil = await ekstrak({ barang: 'gula', jumlah: 0.25, satuan: 'kg' });
      assert.equal(hasil.barangNama, 'Gula pasir');
      assert.ok(katalogDari(hasil.barangNama!).hargaJual > 0);
   });

   it('"indomie goreng laku satu bungkus" menjadi barang ber-merek Indomie', async () => {
      const hasil = await ekstrak({
         barang: 'indomie goreng',
         jumlah: 1,
         satuan: 'bungkus',
      });
      assert.equal(hasil.barangNama, 'Mie instan');
      assert.ok(katalogDari(hasil.barangNama!).hargaJual > 0);
   });
});
