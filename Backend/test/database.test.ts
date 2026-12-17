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
      antrean: async ({ ids, tanggal }) =>
         antrean.filter(
            (b) =>
               (!ids || ids.includes(b.id)) &&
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
            stok_merek: []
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