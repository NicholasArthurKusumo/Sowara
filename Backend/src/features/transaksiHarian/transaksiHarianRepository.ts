import { prisma } from '@/config/prisma.js';

export const transaksiHarianRepository = {
   pada: (tanggal: Date) =>
      prisma.transaksi.findMany({
         where: { tanggal, jenis: { in: ['terjual', 'masuk'] } },
         include: { barang: { select: { nama: true } } },
         orderBy: [{ waktu: 'asc' }, { id: 'asc' }],
      }),
};
