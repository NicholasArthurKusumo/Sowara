import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import { AppError } from '@/utils/appError.js';

export type StokMerekInput = { merek_id: string; stok: number }[];

export const aturStokMerek = (barangId: number, input: StokMerekInput) =>
   prisma.$transaction(async (tx) => {
      const barang = await tx.barang.findUnique({ where: { id: barangId } });
      if (!barang) throw new AppError('Barang tidak ditemukan', 404);

      for (const m of input) {
         const stok = new Prisma.Decimal(m.stok);
         await tx.stokMerek.upsert({
            where: { barangId_merekId: { barangId, merekId: m.merek_id } },
            update: { stok },
            create: { barangId, merekId: m.merek_id, stok },
         });
      }

      const rows = await tx.stokMerek.findMany({ where: { barangId } });
      const jumlahMerek = rows.reduce(
         (a, r) => a.plus(r.stok),
         new Prisma.Decimal(0),
      );
      const total =
         (await tx.stokBarang.findUnique({ where: { barangId } }))?.stok ??
         new Prisma.Decimal(0);

      if (jumlahMerek.gt(total)) {
         const selisih = jumlahMerek.minus(total);
         await tx.transaksi.create({
            data: {
               jenis: 'penyesuaian',
               status: 'tersimpan',
               barangId,
               jumlah: selisih,
               jumlahDasar: selisih,
               satuan: barang.satuanDasar,
               catatan: 'penyesuaian stok merek',
            },
         });
      }
      return tx.stokMerek.findMany({ where: { barangId } });
   });