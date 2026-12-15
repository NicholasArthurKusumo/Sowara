import { prisma } from '@/config/prisma.js';

export const penjualanRepository = {
   pada: (tanggal: Date) =>
      prisma.transaksi.findMany({
         where: { jenis: 'terjual', status: 'tersimpan', tanggal },
         include: { barang: { select: { nama: true } } },
         orderBy: [{ waktu: 'asc' }, { id: 'asc' }],
      }),
};
