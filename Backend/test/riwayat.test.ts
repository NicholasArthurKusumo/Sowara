import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { riwayatQuerySchema } from '@/features/barang/barangSchema.js';
import { geserTanggal, susunRiwayat } from '@/features/barang/riwayatService.js';

const HARI_INI = '2026-12-21';

const baris = [
   { tanggal: '2026-12-21', jenis: 'terjual', jumlah: 3, total: 30000 },
   { tanggal: '2026-12-21', jenis: 'masuk', jumlah: 10, total: 90000 },
   { tanggal: '2026-12-21', jenis: 'habis', jumlah: 0, total: null },
   { tanggal: '2026-12-21', jenis: 'penyesuaian', jumlah: 2, total: null },
   { tanggal: '2026-12-20', jenis: 'terjual', jumlah: 1.5, total: 15000 },
   { tanggal: '2026-12-15', jenis: 'masuk', jumlah: 4, total: 36000 },
   { tanggal: '2026-12-14', jenis: 'terjual', jumlah: 9, total: 90000 },
   { tanggal: '2026-11-24', jenis: 'terjual', jumlah: 5, total: 50000 },
   { tanggal: '2026-11-23', jenis: 'terjual', jumlah: 99, total: 1 },
];

describe('riwayat barang', () => {
   it('geserTanggal menyeberang bulan', () => {
      assert.equal(geserTanggal('2026-12-01', -1), '2026-11-30');
      assert.equal(geserTanggal('2026-12-21', -6), '2026-12-15');
   });

   it('hari hanya menghitung hari ini per jenis', () => {
      const r = susunRiwayat('hari', baris, HARI_INI);
      assert.deepEqual(r.jumlah, {
         terjual: 3,
         masuk: 10,
         habis: 0,
         penyesuaian: 2,
      });
      assert.deepEqual(r.kejadian, {
         terjual: 1,
         masuk: 1,
         habis: 1,
         penyesuaian: 1,
      });
      assert.equal(r.titik.length, 0);
      assert.equal(r.penjualan, 30000);
      assert.equal(r.pembelian, 90000);
   });

   it('minggu punya 7 titik harian dan membuang yang lebih lama', () => {
      const r = susunRiwayat('minggu', baris, HARI_INI);
      assert.equal(r.titik.length, 7);
      assert.equal(r.dari, '2026-12-15');
      assert.equal(r.titik[0]?.mulai, '2026-12-15');
      assert.equal(r.titik[0]?.masuk, 4);
      assert.equal(r.titik[5]?.terjual, 1.5);
      assert.equal(r.titik[6]?.terjual, 3);
      assert.equal(r.jumlah.terjual, 4.5);
   });

   it('bulan mengelompokkan per minggu dalam 28 hari', () => {
      const r = susunRiwayat('bulan', baris, HARI_INI);
      assert.equal(r.titik.length, 4);
      assert.equal(r.dari, '2026-11-24');
      assert.equal(r.titik[0]?.terjual, 5);
      assert.equal(r.titik[2]?.terjual, 9);
      assert.equal(r.titik[3]?.terjual, 4.5);
      assert.equal(r.titik[3]?.masuk, 14);
      assert.equal(r.jumlah.terjual, 18.5);
   });

   it('query rentang bawaan minggu dan menolak nilai asing', () => {
      assert.equal(riwayatQuerySchema.parse({}).rentang, 'minggu');
      assert.equal(riwayatQuerySchema.parse({ rentang: 'hari' }).rentang, 'hari');
      assert.throws(() => riwayatQuerySchema.parse({ rentang: 'tahun' }));
   });
});
