import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import express from 'express';
import {
   antreanRepository,
   type AntreanStore,
} from '@/features/antrean/antreanRepository.js';
import type {
   BarangCocok,
   BarisTransaksi,
   CariTersimpan,
   PerubahanBaris,
} from '@/features/antrean/antreanTypes.js';
import { barangRepository } from '@/features/barang/barangRepository.js';
import { penjualanRepository } from '@/features/penjualan/penjualanRepository.js';
import { transaksiHarianRepository } from '@/features/transaksiHarian/transaksiHarianRepository.js';
import { globalErrorHandler } from '@/middleware/errorMiddleware.js';
import routes from '@/routes/routes.js';
import { keTanggal, tanggalWib } from '@/utils/waktu.js';

const barang = (
   id: number,
   nama: string,
   satuanDasar = 'bungkus',
): BarangCocok => ({
   id,
   nama,
   satuanDasar,
   hargaJual: 3500,
   hargaBeli: null,
   konversi: [{ satuan: 'dus', isi: 40 }],
});

const DAFTAR = [
   barang(1, 'indomie goreng'),
   barang(2, 'indomie soto'),
   barang(3, 'aqua 600ml', 'botol'),
];

const KEMARIN = keTanggal('2000-01-01');

const baris = (ubah: Partial<BarisTransaksi> = {}): BarisTransaksi => ({
   id: 1,
   barangId: 1,
   barangMentah: 'indomie goreng',
   jenis: 'terjual',
   jumlah: 2,
   satuan: null,
   jumlahDasar: 0,
   hargaSatuan: 0,
   bonus: 0,
   target: null,
   status: 'belum_dikonfirmasi',
   catatan: '',
   alasan: null,
   kelompokId: null,
   tanggal: keTanggal(tanggalWib()),
   waktu: new Date('2026-01-01T10:00:00.000Z'),
   barang: DAFTAR[0],
   ...ubah,
});

let server: Server;
let url: string;

const kirim = async (method: string, path: string, body?: unknown) => {
   const response = await fetch(`${url}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
   });
   const text = await response.text();
   return { status: response.status, json: text ? JSON.parse(text) : null };
};

const item = (ubah: Record<string, unknown> = {}) => ({
   barang: 'indomie goreng',
   jumlah: 2,
   satuan: null,
   jenis: 'terjual',
   bonus: 0,
   target: null,
   catatan: '',
   ...ubah,
});

const palsukanTambah = () => {
   mock.method(antreanRepository, 'daftarBarang', async () => DAFTAR);
   mock.method(antreanRepository, 'tambah', async (data: BarisTransaksi[]) =>
      data.map((d, i) => ({
         ...baris(),
         ...d,
         id: i + 1,
         barang: DAFTAR.find((b) => b.id === d.barangId) ?? null,
      })),
   );
};

const palsukanStore = (
   antrean: BarisTransaksi[],
   tersimpan: BarisTransaksi[] = [],
   stok = 0,
) => {
   const perubahan: [number, PerubahanBaris][] = [];
   const pencarian: CariTersimpan[] = [];
   const store: AntreanStore = {
      antrean: async ({ ids, kelompokId, tanggal }) =>
         antrean.filter(
            (b) =>
               (!ids || ids.includes(b.id)) &&
               (!kelompokId || b.kelompokId === kelompokId) &&
               (!tanggal || b.tanggal.getTime() === tanggal.getTime()),
         ),
      cariTersimpan: async (cari) => {
         pencarian.push(cari);
         return (
            tersimpan.find(
               (t) =>
                  cari.jenis.includes(t.jenis) &&
                  (cari.barangId === undefined ||
                     t.barangId === cari.barangId) &&
                  (cari.jumlah === undefined ||
                     Number(t.jumlah) === cari.jumlah),
            ) ?? null
         );
      },
      stok: async () => stok,
      ubah: async (id, data) => {
         perubahan.push([id, data]);
      },
   };
   mock.method(
      antreanRepository,
      'transaksi',
      async (kerja: (s: AntreanStore) => Promise<unknown>) => kerja(store),
   );
   return { perubahan, pencarian };
};

const konfirmasi = (body: unknown) =>
   kirim('POST', '/antrean/konfirmasi', body);

describe('endpoint database', () => {
   before(async () => {
      const app = express();
      app.use(express.json());
      app.use('/api', routes);
      app.use(globalErrorHandler);
      server = createServer(app);
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
   });

   after(() => {
      server.closeAllConnections();
      server.close();
   });

   beforeEach(() => mock.restoreAll());

   for (const [nama, barangId, alasan] of [
      ['Indomie Goreng', 1, null],
      ['aqua', 3, null],
      ['indomie', null, 'merek ambigu'],
      ['rokok', null, 'barang tidak ditemukan'],
      [null, null, 'barang tidak ditemukan'],
   ] as const) {
      it(`POST antrean mencocokkan "${nama}"`, async () => {
         palsukanTambah();

         const hasil = await kirim('POST', '/antrean', {
            transaksi: [item({ barang: nama })],
         });

         assert.equal(hasil.status, 201);
         assert.equal(hasil.json.data[0].barang_id, barangId);
         assert.equal(hasil.json.data[0].alasan, alasan);
         assert.equal(hasil.json.data[0].perlu_perhatian, alasan !== null);
      });
   }

   it('POST antrean menandai jumlah null dan satuan asing', async () => {
      palsukanTambah();

      const hasil = await kirim('POST', '/antrean', {
         transaksi: [
            item({ jumlah: null }),
            item({ satuan: 'ikat' }),
            item({ jenis: 'batal', barang: null, jumlah: null }),
         ],
      });

      assert.deepEqual(
         hasil.json.data.map((d: { alasan: string | null }) => d.alasan),
         ['jumlah tidak disebut', 'satuan tidak dikenal', null],
      );
   });

   it('400 untuk body antrean yang salah', async () => {
      const jalur: [string, string, unknown][] = [
         ['POST', '/antrean', { transaksi: [] }],
         ['POST', '/antrean', { transaksi: [item({ jenis: 'dibeli' })] }],
         ['PATCH', '/antrean/1', {}],
         ['PATCH', '/antrean/abc', { jumlah: 1 }],
         ['POST', '/antrean/konfirmasi', {}],
         ['POST', '/antrean/konfirmasi', { semua_yang_jelas: false }],
         ['POST', '/barang', { nama: '', satuan: 'kg', harga: -1 }],
      ];

      for (const [method, path, body] of jalur) {
         const hasil = await kirim(method, path, body);
         assert.equal(hasil.status, 400, `${method} ${path}`);
      }
   });

   it('GET antrean mengurutkan dan menandai baris kemarin', async () => {
      mock.method(antreanRepository, 'semua', async () => [
         baris({ id: 1, tanggal: KEMARIN, waktu: KEMARIN }),
         baris({ id: 2 }),
         baris({ id: 3, alasan: 'merek ambigu', waktu: KEMARIN }),
      ]);

      const hasil = await kirim('GET', '/antrean');

      assert.deepEqual(
         hasil.json.data.map((d: { id: number }) => d.id),
         [3, 2, 1],
      );
      assert.equal(hasil.json.data[2].dari_kemarin, true);
      assert.equal(hasil.json.data[1].dari_kemarin, false);
   });

   it('PATCH jenis mengubah baris yang sama', async () => {
      const lama = baris({ kelompokId: 'ucapan-1', jenis: 'terjual' });
      const perubahan: [number, PerubahanBaris][] = [];
      mock.method(antreanRepository, 'daftarBarang', async () => DAFTAR);
      mock.method(antreanRepository, 'cari', async () => lama);
      mock.method(
         antreanRepository,
         'ubah',
         async (id: number, data: PerubahanBaris) => {
            perubahan.push([id, data]);
            return { ...lama, jenis: data.jenis ?? lama.jenis };
         },
      );

      const hasil = await kirim('PATCH', '/antrean/1', { jenis: 'masuk' });
      const salah = await kirim('PATCH', '/antrean/1', { jenis: 'batal' });

      assert.equal(hasil.status, 200);
      assert.equal(hasil.json.data.id, 1);
      assert.equal(hasil.json.data.jenis, 'masuk');
      assert.equal(hasil.json.data.kelompokId, 'ucapan-1');
      assert.equal(perubahan.length, 1);
      assert.equal(perubahan[0][1].jenis, 'masuk');
      assert.equal(salah.status, 400);
   });

   it('PATCH menghitung ulang perlu_perhatian', async () => {
      mock.method(antreanRepository, 'daftarBarang', async () => DAFTAR);
      mock.method(antreanRepository, 'cari', async () =>
         baris({
            barangId: null,
            barang: null,
            barangMentah: 'indomie',
            alasan: 'merek ambigu',
         }),
      );
      mock.method(
         antreanRepository,
         'ubah',
         async (_id: number, data: PerubahanBaris) => ({
            ...baris(),
            ...data,
         }),
      );

      const jelas = await kirim('PATCH', '/antrean/1', { barang_id: 2 });
      const masih = await kirim('PATCH', '/antrean/1', { jumlah: 4 });

      assert.equal(jelas.json.data.perlu_perhatian, false);
      assert.equal(masih.json.data.alasan, 'merek ambigu');
   });

   it('404 untuk id antrean dan barang yang tidak ada', async () => {
      mock.method(antreanRepository, 'cari', async () => null);
      mock.method(antreanRepository, 'hapus', async () => 0);

      const ubah = await kirim('PATCH', '/antrean/9', { jumlah: 1 });
      const hapus = await kirim('DELETE', '/antrean/9');
      assert.equal(ubah.status, 404);
      assert.equal(hapus.status, 404);

      mock.method(antreanRepository, 'cari', async () => baris());
      mock.method(antreanRepository, 'daftarBarang', async () => DAFTAR);
      const asing = await kirim('PATCH', '/antrean/1', { barang_id: 99 });
      assert.equal(asing.status, 404);
   });

   it('DELETE antrean membalas 204', async () => {
      mock.method(antreanRepository, 'hapus', async () => 1);

      assert.equal((await kirim('DELETE', '/antrean/1')).status, 204);
   });

   it('konfirmasi menyimpan dengan konversi satuan dan harga barang', async () => {
      const { perubahan } = palsukanStore([baris({ satuan: 'dus' })]);

      const hasil = await konfirmasi({ ids: [1] });

      assert.deepEqual(hasil.json.data, { tersimpan: 1, dilewati: [] });
      assert.deepEqual(perubahan[0][1], {
         status: 'tersimpan',
         satuan: 'dus',
         jumlahDasar: 80,
         hargaSatuan: 3500,
         total: 280000,
      });
   });

   it('semua_yang_jelas melewati yang ragu dan yang dari kemarin', async () => {
      const { perubahan } = palsukanStore([
         baris({ id: 1 }),
         baris({ id: 2, alasan: 'merek ambigu' }),
         baris({ id: 3, tanggal: KEMARIN }),
      ]);

      const hasil = await konfirmasi({ semua_yang_jelas: true });

      assert.deepEqual(hasil.json.data, {
         tersimpan: 1,
         dilewati: [{ id: 2, alasan: 'merek ambigu' }],
      });
      assert.deepEqual(
         perubahan.map(([id]) => id),
         [1],
      );
   });

   it('baris kemarin ikut jika id disebut, id asing dilewati', async () => {
      palsukanStore([baris({ id: 3, tanggal: KEMARIN })]);

      const hasil = await konfirmasi({ ids: [3, 8] });

      assert.equal(hasil.json.data.tersimpan, 1);
      assert.deepEqual(hasil.json.data.dilewati, [
         { id: 8, alasan: 'baris antrean tidak ditemukan' },
      ]);
   });

   it('batal membatalkan transaksi yang cocok', async () => {
      const { perubahan, pencarian } = palsukanStore(
         [baris({ id: 5, jenis: 'batal', jumlah: 2 })],
         [baris({ id: 4, status: 'tersimpan' })],
      );

      const hasil = await konfirmasi({ ids: [5] });

      assert.equal(hasil.json.data.tersimpan, 1);
      assert.equal(pencarian[0].barangId, 1);
      assert.equal(pencarian[0].jumlah, 2);
      assert.deepEqual(perubahan, [
         [4, { status: 'dibatalkan' }],
         [5, { status: 'dibatalkan' }],
      ]);
   });

   it('batal tanpa nama barang mengambil transaksi terakhir', async () => {
      const { pencarian } = palsukanStore(
         [
            baris({
               jenis: 'batal',
               barangId: null,
               barang: null,
               barangMentah: null,
               jumlah: null,
               target: 'terakhir',
            }),
         ],
         [baris({ id: 4, status: 'tersimpan' })],
      );

      await konfirmasi({ ids: [1] });

      assert.equal(pencarian[0].barangId, undefined);
      assert.equal(pencarian[0].jumlah, undefined);
   });

   for (const jenis of ['batal', 'ubah_jumlah'] as const) {
      it(`${jenis} tanpa transaksi yang cocok dilewati`, async () => {
         const { perubahan } = palsukanStore([
            baris({ jenis, target: 'terakhir' }),
         ]);

         const hasil = await konfirmasi({ ids: [1] });

         assert.deepEqual(hasil.json.data, {
            tersimpan: 0,
            dilewati: [
               { id: 1, alasan: 'transaksi yang dimaksud tidak ditemukan' },
            ],
         });
         assert.equal(perubahan.length, 0);
      });
   }

   it('ubah_jumlah terakhir mengubah transaksi sebelumnya', async () => {
      const { perubahan } = palsukanStore(
         [
            baris({
               id: 5,
               jenis: 'ubah_jumlah',
               jumlah: 3,
               target: 'terakhir',
            }),
         ],
         [
            baris({
               id: 4,
               status: 'tersimpan',
               satuan: 'bungkus',
               hargaSatuan: 3000,
            }),
         ],
      );

      await konfirmasi({ ids: [5] });

      assert.deepEqual(perubahan[0], [
         4,
         { jumlah: 3, satuan: 'bungkus', jumlahDasar: 3, total: 9000 },
      ]);
   });

   it('ubah_jumlah tanpa target menyimpan selisih stok', async () => {
      const { perubahan } = palsukanStore(
         [baris({ jenis: 'ubah_jumlah', jumlah: 5 })],
         [],
         12,
      );

      await konfirmasi({ ids: [1] });

      assert.equal(perubahan[0][1].jumlahDasar, -7);
      assert.equal(perubahan[0][1].total, 0);
   });

   it('GET barang menggabungkan stok', async () => {
      mock.method(barangRepository, 'daftar', async () => [DAFTAR[0]]);
      mock.method(barangRepository, 'stok', async () => [
         { barangId: 1, stok: '7.000' },
      ]);

      const hasil = await kirim('GET', '/barang');

      assert.deepEqual(hasil.json.data, [
         {
            id: 1,
            nama: 'indomie goreng',
            satuan: 'bungkus',
            harga: 3500,
            stok: 7,
         },
      ]);
   });

   it('POST barang 201, lalu 409 jika nama bentrok', async () => {
      mock.method(barangRepository, 'cariNama', async () => null);
      mock.method(barangRepository, 'buat', async () => DAFTAR[0]);
      const body = { nama: 'Indomie Goreng', satuan: 'bungkus', harga: 3500 };

      assert.equal((await kirim('POST', '/barang', body)).status, 201);

      mock.method(barangRepository, 'cariNama', async () => DAFTAR[0]);
      const bentrok = await kirim('POST', '/barang', body);
      assert.equal(bentrok.status, 409);
      assert.equal(bentrok.json.msg, 'Nama barang sudah ada');
   });

   it('POST antrean menyimpan kelompokId ke setiap baris', async () => {
      palsukanTambah();

      const hasil = await kirim('POST', '/antrean', {
         kelompokId: 'ucapan-1',
         transaksi: [item(), item({ barang: 'aqua' })],
      });
      const tanpa = await kirim('POST', '/antrean', { transaksi: [item()] });

      assert.equal(hasil.status, 201);
      assert.deepEqual(
         hasil.json.data.map((d: { kelompokId: string }) => d.kelompokId),
         ['ucapan-1', 'ucapan-1'],
      );
      assert.equal(tanpa.json.data[0].kelompokId, null);
   });

   it('GET antrean mengembalikan kelompokId', async () => {
      mock.method(antreanRepository, 'semua', async () => [
         baris({ kelompokId: 'ucapan-1' }),
      ]);

      const hasil = await kirim('GET', '/antrean');

      assert.equal(hasil.json.data[0].kelompokId, 'ucapan-1');
   });

   it('konfirmasi per kelompok hanya menyimpan baris kelompok itu', async () => {
      const { perubahan } = palsukanStore([
         baris({ id: 1, kelompokId: 'a' }),
         baris({ id: 2, kelompokId: 'b' }),
         baris({ id: 3, kelompokId: 'a', alasan: 'merek ambigu' }),
         baris({ id: 4, kelompokId: 'a', tanggal: KEMARIN }),
      ]);

      const hasil = await konfirmasi({ kelompokId: 'a' });

      assert.deepEqual(hasil.json.data, {
         tersimpan: 2,
         dilewati: [{ id: 3, alasan: 'merek ambigu' }],
      });
      assert.deepEqual(
         perubahan.map(([id]) => id),
         [1, 4],
      );
   });

   it('konfirmasi kelompok yang tidak ada membalas 404', async () => {
      palsukanStore([baris({ kelompokId: 'a' })]);

      assert.equal((await konfirmasi({ kelompokId: 'z' })).status, 404);
   });

   it('400 untuk kelompokId yang salah', async () => {
      const jalur: unknown[] = [
         { kelompokId: '' },
         { kelompokId: 'a', ids: [1] },
      ];

      for (const body of jalur) {
         assert.equal((await konfirmasi(body)).status, 400);
      }
      const tambah = await kirim('POST', '/antrean', {
         kelompokId: 'x'.repeat(65),
         transaksi: [item()],
      });
      assert.equal(tambah.status, 400);
   });

   it('DELETE per kelompok membalas 204, lalu 404 jika kosong', async () => {
      const hapus = mock.method(
         antreanRepository,
         'hapusKelompok',
         async () => 2,
      );

      const ada = await kirim('DELETE', '/antrean/kelompok/ucapan-1');
      assert.equal(ada.status, 204);
      assert.deepEqual(hapus.mock.calls[0].arguments, ['ucapan-1']);

      mock.method(antreanRepository, 'hapusKelompok', async () => 0);
      const kosong = await kirim('DELETE', '/antrean/kelompok/ucapan-1');
      assert.equal(kosong.status, 404);
   });

   it('GET ringkasan menghitung transaksi per kelompok', async () => {
      const pada = mock.method(penjualanRepository, 'ringkasan', async () => [
         { id: 1, kelompokId: 'a', jenis: 'terjual', status: 'tersimpan' },
         { id: 2, kelompokId: 'a', jenis: 'terjual', status: 'tersimpan' },
         {
            id: 3,
            kelompokId: 'b',
            jenis: 'masuk',
            status: 'belum_dikonfirmasi',
         },
         { id: 4, kelompokId: 'c', jenis: 'masuk', status: 'tersimpan' },
         {
            id: 5,
            kelompokId: 'c',
            jenis: 'terjual',
            status: 'belum_dikonfirmasi',
         },
         { id: 6, kelompokId: null, jenis: 'terjual', status: 'tersimpan' },
         { id: 7, kelompokId: null, jenis: 'terjual', status: 'tersimpan' },
      ]);

      const hasil = await kirim(
         'GET',
         '/penjualan/ringkasan?tanggal=2026-01-01',
      );

      assert.equal(hasil.status, 200);
      assert.deepEqual(hasil.json.data, {
         tanggal: '2026-01-01',
         total: { jumlah: 5, terkonfirmasi: 3, belum_dikonfirmasi: 2 },
         pembelian: { jumlah: 2, terkonfirmasi: 1, belum_dikonfirmasi: 1 },
         penjualan: { jumlah: 4, terkonfirmasi: 3, belum_dikonfirmasi: 1 },
      });
      assert.deepEqual(pada.mock.calls[0].arguments, [keTanggal('2026-01-01')]);
   });

   const DIBELI = { ...DAFTAR[0], hargaBeli: 3000 };

   it('POST barang meneruskan hargaBeli dan membolehkan kosong', async () => {
      mock.method(barangRepository, 'cariNama', async () => null);
      const buat = mock.method(
         barangRepository,
         'buat',
         async (input: { hargaBeli?: number | null }) => ({
            ...DAFTAR[0],
            hargaBeli: input.hargaBeli ?? null,
         }),
      );
      const body = { nama: 'x', satuan: 'bungkus', harga: 3500 };

      const dengan = await kirim('POST', '/barang', {
         ...body,
         hargaBeli: 3000,
      });
      const tanpa = await kirim('POST', '/barang', body);
      const salah = await kirim('POST', '/barang', { ...body, hargaBeli: -1 });

      assert.equal(dengan.json.data.hargaBeli, 3000);
      assert.equal(buat.mock.calls[0].arguments[0].hargaBeli, 3000);
      assert.equal(tanpa.json.data.hargaBeli, null);
      assert.equal(salah.status, 400);
   });

   it('GET barang menyertakan hargaBeli', async () => {
      mock.method(barangRepository, 'daftar', async () => [DIBELI]);
      mock.method(barangRepository, 'stok', async () => []);

      const hasil = await kirim('GET', '/barang');

      assert.equal(hasil.json.data[0].hargaBeli, 3000);
   });

   it('PATCH barang mengubah harga', async () => {
      const ubah = mock.method(barangRepository, 'ubah', async () => DIBELI);
      mock.method(barangRepository, 'stok', async () => [
         { barangId: 1, stok: '7.000' },
      ]);

      const hasil = await kirim('PATCH', '/barang/1', { hargaBeli: 3000 });

      assert.equal(hasil.status, 200);
      assert.equal(hasil.json.data.hargaBeli, 3000);
      assert.equal(hasil.json.data.stok, 7);
      assert.deepEqual(ubah.mock.calls[0].arguments, [1, { hargaBeli: 3000 }]);
   });

   it('PATCH barang 404 dan 400', async () => {
      mock.method(barangRepository, 'ubah', async () => null);

      const asing = await kirim('PATCH', '/barang/9', { harga: 1 });
      assert.equal(asing.status, 404);
      for (const body of [{}, { nama: 'x' }, { hargaBeli: -1 }]) {
         const hasil = await kirim('PATCH', '/barang/1', body);
         assert.equal(hasil.status, 400, JSON.stringify(body));
      }
   });

   it('GET antrean mengembalikan waktu WIB', async () => {
      mock.method(antreanRepository, 'semua', async () => [baris()]);

      const hasil = await kirim('GET', '/antrean');

      assert.equal(hasil.json.data[0].waktu, '2026-01-01T10:00:00.000+07:00');
   });

   for (const [nama, dibeli, hargaSatuan, total] of [
      ['memakai hargaBeli', DIBELI, 3000, 240000],
      ['tanpa hargaBeli menyimpan total null', DAFTAR[0], 0, null],
   ] as const) {
      it(`konfirmasi masuk ${nama}`, async () => {
         const { perubahan } = palsukanStore([
            baris({ jenis: 'masuk', satuan: 'dus', barang: dibeli }),
         ]);

         await konfirmasi({ ids: [1] });

         assert.equal(perubahan[0][1].hargaSatuan, hargaSatuan);
         assert.equal(perubahan[0][1].total, total);
      });
   }

   it('ubah_jumlah pada barang masuk menghitung ulang dari hargaBeli', async () => {
      const { perubahan } = palsukanStore(
         [
            baris({
               id: 5,
               jenis: 'ubah_jumlah',
               jumlah: 3,
               target: 'terakhir',
               barang: DIBELI,
            }),
         ],
         [
            baris({
               id: 4,
               jenis: 'masuk',
               status: 'tersimpan',
               satuan: 'bungkus',
               hargaSatuan: 3500,
            }),
         ],
      );

      await konfirmasi({ ids: [5] });

      assert.deepEqual(perubahan[0], [
         4,
         {
            jumlah: 3,
            satuan: 'bungkus',
            jumlahDasar: 3,
            hargaSatuan: 3000,
            total: 9000,
         },
      ]);
   });

   it('GET transaksi-harian memberi nomor per kelompok', async () => {
      const jam = (menit: number) =>
         new Date(Date.UTC(2026, 0, 1, 10, menit));
      const tersimpan = (ubah: Partial<BarisTransaksi>) => ({
         ...baris({ status: 'tersimpan', satuan: 'bungkus' }),
         total: 7000,
         hargaSatuan: 3500,
         ...ubah,
      });
      const pada = mock.method(
         transaksiHarianRepository,
         'pada',
         async () => [
            tersimpan({ id: 1, kelompokId: 'a', waktu: jam(1) }),
            tersimpan({
               id: 2,
               kelompokId: 'b',
               waktu: jam(2),
               status: 'belum_dikonfirmasi',
            }),
            tersimpan({ id: 3, waktu: jam(3) }),
            {
               ...tersimpan({
                  id: 4,
                  kelompokId: 'a',
                  waktu: jam(4),
                  jenis: 'masuk',
                  hargaSatuan: 0,
               }),
               total: null,
            },
         ],
      );

      const hasil = await kirim(
         'GET',
         '/transaksi-harian?tanggal=2026-01-01',
      );

      assert.equal(hasil.status, 200);
      assert.deepEqual(pada.mock.calls[0].arguments, [keTanggal('2026-01-01')]);
      assert.deepEqual(hasil.json.data[0], {
         id: 1,
         kelompokId: 'a',
         nomor: 1,
         barang_id: 1,
         barang_nama: 'indomie goreng',
         jumlah: 2,
         satuan: 'bungkus',
         jenis: 'terjual',
         waktu: '2026-01-01T10:01:00.000+07:00',
         hargaSatuan: 3500,
         total: 7000,
      });
      assert.deepEqual(
         hasil.json.data.map((d: { id: number; nomor: number }) => [
            d.id,
            d.nomor,
         ]),
         [
            [1, 1],
            [3, 3],
            [4, 1],
         ],
      );
      assert.equal(hasil.json.data[2].hargaSatuan, null);
      assert.equal(hasil.json.data[2].total, null);
      assert.deepEqual(
         hasil.json.kelompok.map(
            (k: { nomor: number; kelompokId: string; ids: number[] }) => [
               k.nomor,
               k.kelompokId,
               k.ids,
            ],
         ),
         [
            [1, 'a', [1, 4]],
            [2, 'b', [2]],
            [3, null, [3]],
         ],
      );
   });

   it('400 untuk tanggal transaksi-harian yang salah', async () => {
      const hasil = await kirim('GET', '/transaksi-harian?tanggal=2026-02-30');

      assert.equal(hasil.status, 400);
   });

   it('GET penjualan memakai tanggal dan waktu WIB', async () => {
      const pada = mock.method(penjualanRepository, 'pada', async () => [
         baris({ status: 'tersimpan', satuan: 'bungkus' }),
      ]);

      const hasil = await kirim('GET', '/penjualan?tanggal=2026-01-01');

      assert.equal(hasil.status, 200);
      assert.equal(hasil.json.total_transaksi, 1);
      assert.equal(hasil.json.data[0].waktu, '2026-01-01T10:00:00.000+07:00');
      assert.deepEqual(pada.mock.calls[0].arguments, [keTanggal('2026-01-01')]);
   });

   it('400 untuk format tanggal yang salah', async () => {
      for (const tanggal of ['01-01-2026', '2026-02-30', '2026-13-01', '']) {
         const hasil = await kirim('GET', `/penjualan?tanggal=${tanggal}`);
         assert.equal(hasil.status, 400, tanggal);
      }
   });
});

stok_merek: []