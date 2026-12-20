import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import { aturStokMerek } from '@/features/barang/stokMerekService.js';

const dibuat: number[] = [];

const buatBarang = async () => {
   const b = await prisma.barang.create({
      data: {
         nama: `tes-merek-${Date.now()}-${Math.random()}`,
         satuanDasar: 'kg',
         hargaJual: 1000,
      },
   });
   dibuat.push(b.id);
   return b.id;
};

const penyesuaian = (barangId: number) =>
   prisma.transaksi.findMany({ where: { barangId, jenis: 'penyesuaian' } });

const total = async (barangId: number) =>
   (await prisma.stokBarang.findUnique({ where: { barangId } }))?.stok.toString();

after(async () => {
   await prisma.transaksi.deleteMany({ where: { barangId: { in: dibuat } } });
   await prisma.barang.deleteMany({ where: { id: { in: dibuat } } });
   await prisma.$disconnect();
});

describe('stok merek', () => {
   it('menyimpan 2,5 tanpa berubah jadi 2 atau 3', async () => {
      const id = await buatBarang();
      await aturStokMerek(id, [{ merek_id: 'm1', stok: 2.5 }]);
      const merek = await prisma.stokMerek.findUnique({
         where: { barangId_merekId: { barangId: id, merekId: 'm1' } },
      });
      assert.equal(merek?.stok.toString(), '2.5');

      const t = await prisma.transaksi.create({
         data: {
            jenis: 'masuk',
            status: 'tersimpan',
            barangId: id,
            jumlah: new Prisma.Decimal('2.5'),
            jumlahDasar: new Prisma.Decimal('2.5'),
            satuan: 'kg',
         },
      });
      const baca = await prisma.transaksi.findUnique({ where: { id: t.id } });
      assert.equal(baca?.jumlah?.toString(), '2.5');
   });

   it('PUT lebih besar dari total membuat penyesuaian, lebih kecil tidak', async () => {
      const id = await buatBarang();
      await aturStokMerek(id, [{ merek_id: 'm1', stok: 2.5 }]);
      assert.equal((await penyesuaian(id)).length, 1);
      assert.equal(await total(id), '2.5');

      await aturStokMerek(id, [{ merek_id: 'm1', stok: 1 }]);
      assert.equal((await penyesuaian(id)).length, 1);
      assert.equal(await total(id), '2.5');
   });

   it('penyesuaian tidak masuk hitungan penjualan', async () => {
      const id = await buatBarang();
      await aturStokMerek(id, [{ merek_id: 'm1', stok: 4 }]);
      assert.equal((await penyesuaian(id)).length, 1);
      const terjual = await prisma.transaksi.count({
         where: { barangId: id, jenis: 'terjual', status: 'tersimpan' },
      });
      assert.equal(terjual, 0);
      assert.equal(await total(id), '4');
   });
});