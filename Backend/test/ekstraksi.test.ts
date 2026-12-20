import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it, mock } from 'node:test';
import express from 'express';
import { antreanRepository } from '@/features/antrean/antreanRepository.js';
import { ekstraksiRepository } from '@/features/ekstraksi/ekstraksiRepository.js';
import { globalErrorHandler } from '@/middleware/errorMiddleware.js';
import routes from '@/routes/routes.js';

const API_KEY = 'kunci-uji-rahasia';

const barang = (
   id: number,
   nama: string,
   satuanDasar = 'bungkus',
   merek: string[] = [],
) => ({
   id,
   nama,
   satuanDasar,
   stokMerek: merek.map((merekId) => ({ merekId })),
});

const DAFTAR = [
   barang(1, 'telur', 'butir'),
   barang(2, 'indomie goreng'),
   barang(3, 'indomie soto'),
   barang(4, 'aqua 600ml', 'botol'),
   barang(5, 'mie instan', 'bungkus', ['M-sarimi', 'M-pop-mie']),
   barang(6, 'kecap', 'botol', ['M-abc']),
   barang(7, 'sirup', 'botol', ['M-abc']),
   barang(8, 'sabun batu', 'batang'),
   barang(9, 'sabun batik', 'batang'),
];

const item = (ubah: Record<string, unknown> = {}) => ({
   barang: 'telur',
   jumlah: 2,
   satuan: 'kg',
   jenis: 'terjual',
   harga: null,
   bonus: 0,
   target: null,
   catatan: '',
   ...ubah,
});

type Recorded = { url?: string; key?: string; body: string };

const recorded: Recorded[] = [];
let reply: (res: ServerResponse) => void;
let mlServer: Server;
let apiServer: Server;
let apiUrl: string;
let mlUrl: string;

const listen = async (server: Server) => {
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const replyJson = (status: number, body: unknown) => (res: ServerResponse) => {
   res.writeHead(status, { 'Content-Type': 'application/json' });
   res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

const hasilMl = (transaksi: unknown[], status = 'ok') => {
   reply = replyJson(200, { status, transaksi });
};

const kirim = async (body: unknown = { teks: 'telur dua kilo laku' }) => {
   const response = await fetch(`${apiUrl}/api/ekstraksi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
   });
   const text = await response.text();
   return { status: response.status, text, json: JSON.parse(text) };
};

const satu = async (ubah: Record<string, unknown>) => {
   hasilMl([item(ubah)]);
   const hasil = await kirim();
   assert.equal(hasil.status, 200, hasil.text);
   return hasil.json.data.transaksi[0];
};

describe('POST /api/ekstraksi', () => {
   before(async () => {
      mlServer = createServer((req, res) => {
         const chunks: Buffer[] = [];
         req.on('data', (chunk) => chunks.push(chunk));
         req.on('end', () => {
            recorded.push({
               url: req.url,
               key: req.headers['x-api-key'] as string,
               body: Buffer.concat(chunks).toString(),
            });
            reply(res);
         });
      });
      mlUrl = await listen(mlServer);

      const app = express();
      app.use(express.json());
      app.use('/api', routes);
      app.use(globalErrorHandler);
      apiServer = createServer(app);
      apiUrl = await listen(apiServer);
   });

   after(() => {
      for (const server of [apiServer, mlServer]) {
         server.closeAllConnections();
         server.close();
      }
   });

   beforeEach(() => {
      mock.restoreAll();
      recorded.length = 0;
      hasilMl([item()]);
      process.env.STT_URL = mlUrl;
      process.env.STT_API_KEY = API_KEY;
      mock.method(ekstraksiRepository, 'daftarBarang', async () => DAFTAR);
      mock.method(ekstraksiRepository, 'daftarMerek', async () => [
         { barangId: 2, merekNama: 'Chiki Balls' },
      ]);
   });

   it('mengirim teks dengan kunci dan mengisi barang yang cocok persis', async () => {
      hasilMl([item({ barang: 'Telur' })]);

      const hasil = await kirim({ teks: '  telur dua kilo laku  ' });

      assert.equal(hasil.status, 200);
      assert.equal(recorded[0].url, '/ekstrak');
      assert.equal(recorded[0].key, API_KEY);
      assert.deepEqual(JSON.parse(recorded[0].body), {
         teks: 'telur dua kilo laku',
      });
      assert.deepEqual(hasil.json.data, {
         status: 'ok',
         transaksi: [
            {
               barangId: 1,
               barangNama: 'telur',
               barangMentah: 'Telur',
               jumlah: 2,
               satuan: 'kg',
               satuanBawaan: false,
               jenis: 'terjual',
               bonus: 0,
               target: null,
               catatan: '',
               perluKonfirmasi: false,
               alasan: null,
            },
         ],
      });
   });

   for (const [nama, barangId] of [
      ['tulur', 1],
      ['indomi goreng', 2],
      ['sarimi', 5],
      ['pop mie', 5],
      ['chiki balls', 2],
      ['aqua 600 ml', 4],
   ] as const) {
      it(`mencocokkan "${nama}"`, async () => {
         const hasil = await satu({ barang: nama });

         assert.equal(hasil.barangId, barangId);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.perluKonfirmasi, false);
      });
   }

   for (const nama of ['rokok', 'teh', 'aqua 1500ml']) {
      it(`tidak mencocokkan "${nama}" yang tidak ada di katalog`, async () => {
         const hasil = await satu({ barang: nama, satuan: null });

         assert.equal(hasil.barangId, null);
         assert.equal(hasil.barangNama, null);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.satuan, null);
         assert.equal(hasil.satuanBawaan, false);
         assert.equal(hasil.perluKonfirmasi, true);
         assert.match(hasil.alasan, /tidak ditemukan/);
      });
   }

   for (const nama of ['abc', 'sabun bat']) {
      it(`menandai "${nama}" ambigu`, async () => {
         const hasil = await satu({ barang: nama });

         assert.equal(hasil.barangId, null);
         assert.equal(hasil.perluKonfirmasi, true);
         assert.match(hasil.alasan, /ambigu/);
      });
   }

   const NAMA_LENGKAP = [
      barang(1, 'telur', 'butir'),
      barang(2, 'indomie goreng'),
      barang(3, 'indomie soto'),
      barang(4, 'aqua 600ml', 'botol'),
      barang(10, 'gula pasir', 'kg'),
      barang(11, 'minyak goreng', 'liter'),
      barang(13, 'teh botol', 'botol'),
      barang(14, 'sabun mandi', 'batang'),
   ];

   const pakaiNamaLengkap = () => {
      mock.method(
         ekstraksiRepository,
         'daftarBarang',
         async () => NAMA_LENGKAP,
      );
      mock.method(ekstraksiRepository, 'daftarMerek', async () => []);
   };

   for (const [nama, barangId, barangNama, satuanDasar, sebagian] of [
      ['gula', 10, 'gula pasir', 'kg', true],
      ['minyak', 11, 'minyak goreng', 'liter', true],
      ['teh', 13, 'teh botol', 'botol', true],
      ['aqua', 4, 'aqua 600ml', 'botol', true],
      ['sabun', 14, 'sabun mandi', 'batang', true],
      ['indomie goreng', 2, 'indomie goreng', 'bungkus', false],
      ['tulur', 1, 'telur', 'butir', false],
   ] as const) {
      it(`mencocokkan nama "${nama}" ke "${barangNama}"`, async () => {
         pakaiNamaLengkap();

         const hasil = await satu({ barang: nama, satuan: null });

         assert.equal(hasil.barangId, barangId);
         assert.equal(hasil.barangNama, barangNama);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.satuan, satuanDasar);
         assert.equal(hasil.satuanBawaan, true);
         assert.equal(hasil.perluKonfirmasi, sebagian);
         assert.equal(
            hasil.alasan,
            sebagian ? `dicocokkan sebagian dengan '${barangNama}'` : null,
         );
      });
   }

   it('mencocokkan "teh" penuh jika "teh" dan "teh botol" terdaftar', async () => {
      mock.method(ekstraksiRepository, 'daftarBarang', async () => [
         barang(13, 'teh botol', 'botol'),
         barang(15, 'teh'),
      ]);
      mock.method(ekstraksiRepository, 'daftarMerek', async () => []);

      const hasil = await satu({ barang: 'teh' });

      assert.equal(hasil.barangId, 15);
      assert.equal(hasil.barangNama, 'teh');
      assert.equal(hasil.perluKonfirmasi, false);
      assert.equal(hasil.alasan, null);
   });

   it('tidak memilih jika lebih dari satu barang memuat kata itu', async () => {
      pakaiNamaLengkap();

      const hasil = await satu({ barang: 'indomie', satuan: null });

      assert.equal(hasil.barangId, null);
      assert.equal(hasil.barangNama, null);
      assert.equal(hasil.barangMentah, 'indomie');
      assert.equal(hasil.satuan, null);
      assert.equal(hasil.satuanBawaan, false);
      assert.equal(hasil.perluKonfirmasi, true);
      assert.equal(
         hasil.alasan,
         'lebih dari satu barang cocok: indomie goreng, indomie soto',
      );
   });

   for (const nama of ['rokok', 'xyzqw']) {
      it(`kata "${nama}" tetap tidak ditemukan`, async () => {
         pakaiNamaLengkap();

         const hasil = await satu({ barang: nama });

         assert.equal(hasil.barangId, null);
         assert.equal(hasil.alasan, 'barang tidak ditemukan di katalog');
      });
   }

   const NAMA_SEED = [
      barang(2, 'indomie goreng'),
      barang(3, 'indomie soto'),
      barang(4, 'aqua 600ml', 'botol'),
      barang(8, 'telur', 'butir'),
      barang(10, 'gula pasir', 'kg'),
      barang(12, 'kapal api', 'sachet'),
   ];

   const pakaiNamaSeed = () => {
      mock.method(ekstraksiRepository, 'daftarBarang', async () => NAMA_SEED);
      mock.method(ekstraksiRepository, 'daftarMerek', async () => []);
   };

   for (const nama of ['mil instan', 'Mi Instan', 'mie instan', 'mi']) {
      it(`alias "${nama}" tetap ambigu di antara indomie`, async () => {
         pakaiNamaSeed();

         const hasil = await satu({ barang: nama, satuan: null });

         assert.equal(hasil.barangId, null);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.perluKonfirmasi, true);
         assert.equal(
            hasil.alasan,
            'lebih dari satu barang cocok: indomie goreng, indomie soto',
         );
      });
   }

   for (const [nama, barangId, barangNama] of [
      ['kopi', 12, 'kapal api'],
      ['air putih', 4, 'aqua 600ml'],
      ['Air Mineral', 4, 'aqua 600ml'],
   ] as const) {
      it(`alias "${nama}" mengisi ${barangNama} tetapi ragu`, async () => {
         pakaiNamaSeed();

         const hasil = await satu({ barang: nama, satuan: null });

         assert.equal(hasil.barangId, barangId);
         assert.equal(hasil.barangNama, barangNama);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.perluKonfirmasi, true);
         assert.equal(hasil.alasan, `dicocokkan sebagian dengan '${barangNama}'`);
      });
   }

   for (const [nama, barangId, barangNama] of [
      ['gual', 10, 'gula pasir'],
      ['gula merah', 10, 'gula pasir'],
   ] as const) {
      it(`memperkirakan "${nama}" sebagai ${barangNama}`, async () => {
         pakaiNamaSeed();

         const hasil = await satu({ barang: nama, satuan: null });

         assert.equal(hasil.barangId, barangId);
         assert.equal(hasil.barangNama, barangNama);
         assert.equal(hasil.barangMentah, nama);
         assert.equal(hasil.perluKonfirmasi, true);
         assert.equal(
            hasil.alasan,
            `perkiraan terdekat dari '${nama}': ${barangNama}`,
         );
      });
   }

   it('tidak memperkirakan jika dua kandidat terdekat seri', async () => {
      mock.method(ekstraksiRepository, 'daftarBarang', async () => [
         barang(20, 'gulu'),
         barang(21, 'gala'),
      ]);
      mock.method(ekstraksiRepository, 'daftarMerek', async () => []);

      const hasil = await satu({ barang: 'gual' });

      assert.equal(hasil.barangId, null);
      assert.equal(hasil.alasan, 'barang tidak ditemukan di katalog');
   });

   it('tidak memperkirakan nama dengan kurang dari 3 huruf', async () => {
      pakaiNamaSeed();

      const hasil = await satu({ barang: 'gu' });

      assert.equal(hasil.barangId, null);
      assert.equal(hasil.alasan, 'barang tidak ditemukan di katalog');
   });

   for (const [masukan, terkirim] of [
      ['beras masuk seklio', 'beras masuk sekilo'],
      ['gula laku Sekiloan', 'gula laku sekilo'],
      ['gula laku sekilo', 'gula laku sekilo'],
      ['telur lima ribu sekilo laku dua kilo', 'telur lima ribu sekilo laku dua kilo'],
      ['seklion dan asekiloan laku dua', 'seklion dan asekiloan laku dua'],
   ] as const) {
      it(`mengirim "${masukan}" sebagai "${terkirim}"`, async () => {
         const hasil = await kirim({ teks: masukan });

         assert.equal(hasil.status, 200, hasil.text);
         assert.deepEqual(JSON.parse(recorded[0].body), { teks: terkirim });
      });
   }

   it('mengisi satuan bawaan jika satuan null', async () => {
      const hasil = await satu({ barang: 'aqua 600ml', satuan: null });

      assert.equal(hasil.satuan, 'botol');
      assert.equal(hasil.satuanBawaan, true);
      assert.equal(hasil.perluKonfirmasi, false);
   });

   it('menandai jenis null dan tidak menyimpan apa pun', async () => {
      const tambah = mock.method(antreanRepository, 'tambah', async () => []);

      const hasil = await satu({ jenis: null });

      assert.equal(hasil.jenis, null);
      assert.equal(hasil.barangId, 1);
      assert.equal(hasil.perluKonfirmasi, true);
      assert.match(hasil.alasan, /jenis/);
      assert.equal(tambah.mock.callCount(), 0);
   });

   it('menandai semua item jika ekstraktor meminta konfirmasi', async () => {
      hasilMl(
         [item({ catatan: 'satu jumlah untuk beberapa barang' }), item()],
         'perlu_konfirmasi',
      );

      const hasil = await kirim();

      assert.equal(hasil.json.data.status, 'perlu_konfirmasi');
      assert.deepEqual(
         hasil.json.data.transaksi.map(
            (t: { perluKonfirmasi: boolean }) => t.perluKonfirmasi,
         ),
         [true, true],
      );
      assert.match(hasil.json.data.transaksi[0].alasan, /satu jumlah/);
   });

   it('menandai item yang berstatus perlu_konfirmasi', async () => {
      const hasil = await satu({ status: 'perlu_konfirmasi' });

      assert.equal(hasil.perluKonfirmasi, true);
   });

   it('tidak menuntut nama barang untuk batal transaksi terakhir', async () => {
      const hasil = await satu({
         barang: null,
         jumlah: null,
         satuan: null,
         jenis: 'batal',
         target: 'terakhir',
      });

      assert.equal(hasil.perluKonfirmasi, false);
   });

   it('menandai nama barang yang tidak disebut', async () => {
      const hasil = await satu({ barang: null });

      assert.equal(hasil.perluKonfirmasi, true);
      assert.match(hasil.alasan, /tidak disebut/);
   });

   it('tidak menggandakan alasan yang sama dengan catatan', async () => {
      hasilMl(
         [
            item({
               barang: null,
               jenis: null,
               catatan: 'nama barang tidak disebut; kata aksi tidak disebut',
            }),
         ],
         'perlu_konfirmasi',
      );

      const hasil = await kirim();

      assert.equal(
         hasil.json.data.transaksi[0].alasan,
         'nama barang tidak disebut; jenis transaksi tidak dikenali; kata aksi tidak disebut',
      );
   });

   it('menerima item tanpa nama barang dari ekstraktor', async () => {
      hasilMl(
         [item({ barang: null, catatan: 'nama barang tidak disebut' })],
         'perlu_konfirmasi',
      );

      const hasil = await kirim();

      assert.equal(hasil.status, 200, hasil.text);
      const [transaksi] = hasil.json.data.transaksi;
      assert.equal(transaksi.barangId, null);
      assert.equal(transaksi.barangMentah, null);
      assert.equal(transaksi.perluKonfirmasi, true);
      assert.equal(transaksi.catatan, 'nama barang tidak disebut');
      assert.equal(transaksi.alasan, 'nama barang tidak disebut');
   });

   it('mengembalikan daftar kosong jika tidak ada transaksi', async () => {
      hasilMl([], 'tidak_ada_transaksi');

      const hasil = await kirim();

      assert.equal(hasil.status, 200);
      assert.deepEqual(hasil.json.data, {
         status: 'tidak_ada_transaksi',
         transaksi: [],
      });
   });

   for (const body of [
      {},
      { teks: '   ' },
      { teks: 5 },
      { teks: 'a'.repeat(501) },
   ]) {
      it(`400 untuk body ${JSON.stringify(body).slice(0, 30)}`, async () => {
         const hasil = await kirim(body);

         assert.equal(hasil.status, 400);
         assert.equal(recorded.length, 0);
      });
   }

   it('502 yang jelas jika layanan ML mati', async () => {
      const closed = createServer();
      const closedUrl = await listen(closed);
      closed.close();
      await once(closed, 'close');
      process.env.STT_URL = closedUrl;

      const hasil = await kirim();

      assert.equal(hasil.status, 502);
      assert.match(hasil.json.msg, /tidak tersedia/);
   });

   it('504 jika layanan ML melewati batas waktu 30 detik', async () => {
      const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
      const timeout = mock.method(AbortSignal, 'timeout', () =>
         originalTimeout(50),
      );
      reply = () => {};

      const hasil = await kirim();

      assert.equal(hasil.status, 504);
      assert.deepEqual(timeout.mock.calls[0].arguments, [30_000]);
   });

   for (const mlStatus of [401, 404, 500]) {
      it(`502 jika layanan ML menjawab ${mlStatus}`, async () => {
         reply = replyJson(mlStatus, { detail: `kunci ${API_KEY}` });

         const hasil = await kirim();

         assert.equal(hasil.status, 502);
         assert.ok(!hasil.text.includes(API_KEY));
      });
   }

   for (const body of ['<html>', { transaksi: 'x' }]) {
      it(`502 untuk respons ML ${JSON.stringify(body)}`, async () => {
         reply = replyJson(200, body);

         const hasil = await kirim();

         assert.equal(hasil.status, 502);
      });
   }
});
