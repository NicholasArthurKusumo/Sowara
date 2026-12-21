import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import type {
   BarangInput,
   UbahBarangInput,
} from '@/features/barang/barangSchema.js';

export const barangRepository = {
   daftar: () =>
      prisma.barang.findMany({
         orderBy: { nama: 'asc' },
         include: { stokMerek: true },
   }),

   stok: () => prisma.stokBarang.findMany(),

   cari: (id: number) => prisma.barang.findUnique({ where: { id } }),

   transaksiRentang: (barangId: number, dari: Date, sampai: Date) =>
      prisma.transaksi.findMany({
         where: {
            barangId,
            status: 'tersimpan',
            jenis: { in: ['terjual', 'masuk', 'habis', 'penyesuaian'] },
            tanggal: { gte: dari, lte: sampai },
         },
         select: {
            tanggal: true,
            jenis: true,
            jumlahDasar: true,
            total: true,
         },
      }),

   ubah: async (id: number, { harga, hargaBeli }: UbahBarangInput) => {
      try {
         return await prisma.barang.update({
            where: { id },
            data: { hargaJual: harga, hargaBeli },
         });
      } catch (error) {
         if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2025'
         ) {
            return null;
         }
         throw error;
      }
   },

   cariNama: (nama: string) =>
      prisma.barang.findFirst({
         where: { nama: { equals: nama, mode: 'insensitive' } },
      }),

   buat: async ({ nama, satuan, harga, hargaBeli }: BarangInput) => {
      try {
         return await prisma.barang.create({
            data: { nama, satuanDasar: satuan, hargaJual: harga, hargaBeli },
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
