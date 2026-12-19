import { prisma } from '@/config/prisma.js';

export const ekstraksiRepository = {
   daftarBarang: () =>
      prisma.barang.findMany({
         select: {
            id: true,
            nama: true,
            satuanDasar: true,
            stokMerek: { select: { merekId: true } },
         },
         orderBy: { nama: 'asc' },
      }),

   daftarMerek: () =>
      prisma.transaksi.findMany({
         where: {
            status: 'tersimpan',
            barangId: { not: null },
            merekNama: { not: null },
         },
         distinct: ['barangId', 'merekNama'],
         select: { barangId: true, merekNama: true },
      }),
};
