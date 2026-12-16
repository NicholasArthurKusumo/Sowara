import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import type { BarangInput } from '@/features/barang/barangSchema.js';

export const barangRepository = {
   daftar: () =>
      prisma.barang.findMany({
         orderBy: { nama: 'asc' },
         include: { stokMerek: true },
   }),

   stok: () => prisma.stokBarang.findMany(),

   cariNama: (nama: string) =>
      prisma.barang.findFirst({
         where: { nama: { equals: nama, mode: 'insensitive' } },
      }),

   buat: async ({ nama, satuan, harga }: BarangInput) => {
      try {
         return await prisma.barang.create({
            data: { nama, satuanDasar: satuan, hargaJual: harga },
         });
      } catch (error) {
         if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
         ) {
            return null;
         }
         throw error;
      }
   },
};
