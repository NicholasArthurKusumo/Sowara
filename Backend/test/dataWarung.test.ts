import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, afterEach, before, describe, it, mock } from 'node:test';
import { Prisma } from '@prisma/client';
import express from 'express';
import {
   dataWarungRepository,
   type DataWarungStore,
} from '@/features/dataWarung/dataWarungRepository.js';
import { hapusDataTransaksi } from '@/features/dataWarung/dataWarungService.js';
import { globalErrorHandler } from '@/middleware/errorMiddleware.js';
import routes from '@/routes/routes.js';

const desimal = (n: number | string) => new Prisma.Decimal(n);

const buatStoreTiruan = (
   stok: { barangId: number; stok: Prisma.Decimal }[],
   catatan: string[],
   gagalDi?: 'hapus' | 'saldo',
): DataWarungStore =>
   ({
      stokPerBarang: async () => {
         catatan.push('stok');
         return stok;
      },
      hapusTransaksi: async () => {
         catatan.push('hapus');
         if (gagalDi === 'hapus') throw new Error('gagal hapus');
         return 7;
      },
      catatSaldoAwal: async (saldo: { barangId: number; stok: Prisma.Decimal }[]) => {
         catatan.push(`saldo:${saldo.map((s) => `${s.barangId}=${s.stok}`).join(',')}`);
         if (gagalDi === 'saldo') throw new Error('gagal saldo');
         return saldo.length;
      },
   }) as unknown as DataWarungStore;

const pakaiStore = (store: DataWarungStore) =>
   mock.method(dataWarungRepository, 'transaksi', async (kerja: (s: DataWarungStore) => Promise<unknown>) => kerja(store));

describe('hapusDataTransaksi', () => {
   afterEach(() => mock.restoreAll());

   it('membaca stok dulu, menghapus transaksi, lalu mencatat saldo awal', async () => {
      const catatan: string[] = [];
      pakaiStore(buatStoreTiruan([{ barangId: 1, stok: desimal(12) }, { barangId: 2, stok: desimal('3.5') }], catatan));
      const hasil = await hapusDataTransaksi();
      assert.deepEqual(catatan, ['stok', 'hapus', 'saldo:1=12,2=3.5']);
      assert.deepEqual(hasil, { transaksiDihapus: 7, saldoAwalDicatat: 2 });
   });

   it('stok nol tidak dicatat, stok minus tetap dibawa', async () => {
      const catatan: string[] = [];
      pakaiStore(buatStoreTiruan([{ barangId: 1, stok: desimal(0) }, { barangId: 2, stok: desimal(-4) }], catatan));
      const hasil = await hapusDataTransaksi();
      assert.deepEqual(catatan, ['stok', 'hapus', 'saldo:2=-4']);
      assert.equal(hasil.saldoAwalDicatat, 1);
   });

   it('tidak ada barang: hanya menghapus', async () => {
      const catatan: string[] = [];
      pakaiStore(buatStoreTiruan([], catatan));
      const hasil = await hapusDataTransaksi();
      assert.deepEqual(catatan, ['stok', 'hapus', 'saldo:']);
      assert.deepEqual(hasil, { transaksiDihapus: 7, saldoAwalDicatat: 0 });
   });

   it('kegagalan di tengah dilempar ke atas supaya transaksi database dibatalkan', async () => {
      for (const gagalDi of ['hapus', 'saldo'] as const) {
         const catatan: string[] = [];
         const tiruan = pakaiStore(buatStoreTiruan([{ barangId: 1, stok: desimal(5) }], catatan, gagalDi));
         await assert.rejects(hapusDataTransaksi(), /gagal/);
         assert.equal(tiruan.mock.callCount(), 1);
         tiruan.mock.restore();
      }
   });
});

describe('DELETE /api/data-transaksi', () => {
   let server: Server;
   let url: string;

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
      server.close();
   });

   afterEach(() => mock.restoreAll());

   it('mengembalikan jumlah yang dihapus', async () => {
      pakaiStore(buatStoreTiruan([{ barangId: 1, stok: desimal(2) }], []));
      const respons = await fetch(`${url}/api/data-transaksi`, { method: 'DELETE' });
      assert.equal(respons.status, 200);
      assert.deepEqual(await respons.json(), { data: { transaksiDihapus: 7, saldoAwalDicatat: 1 } });
   });

   it('gagal dengan 500 bila database bermasalah', async () => {
      pakaiStore(buatStoreTiruan([{ barangId: 1, stok: desimal(2) }], [], 'hapus'));
      const respons = await fetch(`${url}/api/data-transaksi`, { method: 'DELETE' });
      assert.equal(respons.status, 500);
   });

   it('hanya menerima DELETE', async () => {
      const respons = await fetch(`${url}/api/data-transaksi`, { method: 'POST' });
      assert.equal(respons.status, 404);
   });
});
