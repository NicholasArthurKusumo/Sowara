import { prisma } from '@/config/prisma.js';

export const penjualanRepository = {
   ringkasan: (tanggal: Date) =>
      prisma.transaksi.findMany({
         where: {
            tanggal,
            jenis: { in: ['terjual', 'masuk'] },
            status: { in: ['tersimpan', 'belum_dikonfirmasi'] },
         },
         select: { id: true, kelompokId: true, jenis: true, status: true },
      }),

   pada: (tanggal: Date) =>
      prisma.transaksi.findMany({
         where: { jenis: 'terjual', status: 'tersimpan', tanggal },
         include: { barang: { select: { nama: true } } },
         orderBy: [{ waktu: 'asc' }, { id: 'asc' }],
      }),
};
