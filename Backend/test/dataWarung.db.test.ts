import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

const alamat = process.env.TEST_DATABASE_URL ?? '';
const aman = /\/[a-z0-9_]*_test(\?.*)?$/i.test(alamat);

describe('hapusDataTransaksi di database uji', { skip: !aman && 'set TEST_DATABASE_URL ke database yang namanya berakhiran _test' }, () => {
   let prisma: typeof import('@/config/prisma.js').prisma;
   let dataWarungRepository: typeof import('@/features/dataWarung/dataWarungRepository.js').dataWarungRepository;
   let hapusDataTransaksi: typeof import('@/features/dataWarung/dataWarungService.js').hapusDataTransaksi;

   before(async () => {
      process.env.DATABASE_URL = alamat;
      ({ prisma } = await import('@/config/prisma.js'));
      ({ dataWarungRepository } = await import('@/features/dataWarung/dataWarungRepository.js'));
      ({ hapusDataTransaksi } = await import('@/features/dataWarung/dataWarungService.js'));
   });

   after(async () => {
      await prisma?.$disconnect();
   });

   const hitung = async () => ({
      barang: await prisma.barang.count(),
      konversi: await prisma.konversiSatuan.count(),
      riwayat: await prisma.riwayatHarga.count(),
      merek: await prisma.stokMerek.count(),
      transaksi: await prisma.transaksi.count(),
   });

   const stok = async () =>
      Object.fromEntries(
         (await prisma.stokBarang.findMany({ orderBy: { barangId: 'asc' } })).map((s) => [s.nama, Number(s.stok)]),
      );

   beforeEach(async () => {
      await prisma.$executeRawUnsafe(
         'TRUNCATE TABLE transaksi, stok_merek, riwayat_harga, konversi_satuan, barang RESTART IDENTITY CASCADE',
      );
      const beras = await prisma.barang.create({ data: { nama: 'beras', satuanDasar: 'kg', hargaJual: 15000 } });
      const telur = await prisma.barang.create({ data: { nama: 'telur', satuanDasar: 'butir', hargaJual: 2500 } });
      await prisma.konversiSatuan.create({ data: { barangId: beras.id, satuan: 'karung', isi: 25 } });
      await prisma.riwayatHarga.create({ data: { barangId: beras.id, harga: 15000 } });
      await prisma.stokMerek.create({ data: { barangId: beras.id, merekId: 'm1', stok: 4 } });
      await prisma.transaksi.createMany({
         data: [
            { barangId: beras.id, jenis: 'masuk', jumlah: 10, satuan: 'kg', jumlahDasar: 10, status: 'tersimpan', total: 100000, kelompokId: 'k1' },
            { barangId: beras.id, jenis: 'terjual', jumlah: 3, satuan: 'kg', jumlahDasar: 3, status: 'tersimpan', total: 45000, kelompokId: 'k1' },
            { barangId: beras.id, jenis: 'penyesuaian', jumlah: 2, satuan: 'kg', jumlahDasar: 2, status: 'tersimpan' },
            { barangId: beras.id, jenis: 'terjual', jumlah: 1, satuan: 'kg', jumlahDasar: 1, status: 'belum_dikonfirmasi', kelompokId: 'k2' },
            { barangId: telur.id, jenis: 'masuk', jumlah: 30, satuan: 'butir', jumlahDasar: 30, status: 'dibatalkan' },
         ],
      });
   });

   it('menghapus semua transaksi tetapi stok, barang, konversi, riwayat harga dan stok merek tetap', async () => {
      const sebelum = await hitung();
      const stokSebelum = await stok();
      assert.deepEqual(stokSebelum, { beras: 9, telur: 0 });

      const hasil = await hapusDataTransaksi();
      assert.deepEqual(hasil, { transaksiDihapus: 5, saldoAwalDicatat: 1 });

      const sesudah = await hitung();
      assert.deepEqual({ ...sesudah, transaksi: 0 }, { ...sebelum, transaksi: 0 });
      assert.equal(sesudah.transaksi, 1);
      assert.deepEqual(await stok(), stokSebelum);
      assert.equal(await prisma.transaksi.count({ where: { status: 'belum_dikonfirmasi' } }), 0);
      assert.equal(await prisma.transaksi.count({ where: { jenis: { in: ['terjual', 'masuk'] } } }), 0);
      assert.equal(Number((await prisma.stokMerek.findFirstOrThrow()).stok), 4);
   });

   it('dijalankan dua kali tetap menjaga stok', async () => {
      await hapusDataTransaksi();
      const hasil = await hapusDataTransaksi();
      assert.deepEqual(hasil, { transaksiDihapus: 1, saldoAwalDicatat: 1 });
      assert.deepEqual(await stok(), { beras: 9, telur: 0 });
   });

   it('batal seluruhnya bila ada kegagalan di tengah', async () => {
      const sebelum = await hitung();
      const stokSebelum = await stok();
      await assert.rejects(
         dataWarungRepository.transaksi(async (store) => {
            await store.hapusTransaksi();
            throw new Error('putus di tengah');
         }),
         /putus di tengah/,
      );
      assert.deepEqual(await hitung(), sebelum);
      assert.deepEqual(await stok(), stokSebelum);
   });
});
