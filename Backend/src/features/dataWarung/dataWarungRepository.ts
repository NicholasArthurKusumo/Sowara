import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import { AppError } from '@/utils/appError.js';

type Saldo = {
   barangId: number;
   satuanDasar: string;
   stok: Prisma.Decimal;
};

const buatStore = (db: Prisma.TransactionClient) => ({
   stokPerBarang: (): Promise<Saldo[]> =>
      db.stokBarang.findMany({
         select: { barangId: true, satuanDasar: true, stok: true },
         orderBy: { barangId: 'asc' },
      }) as Promise<Saldo[]>,

   hapusTransaksi: async () => {
      const { count } = await db.transaksi.deleteMany({});
      return count;
   },

   catatSaldoAwal: async (saldo: Saldo[]) => {
      if (!saldo.length) return 0;
      const { count } = await db.transaksi.createMany({
         data: saldo.map(({ barangId, satuanDasar, stok }) => ({
            barangId,
            jenis: 'penyesuaian' as const,
            jumlah: stok,
            satuan: satuanDasar,
            jumlahDasar: stok,
            hargaSatuan: 0,
            total: 0,
            status: 'tersimpan' as const,
            catatan: 'saldo awal setelah hapus data transaksi',
         })),
      });
      return count;
   },
});

export type DataWarungStore = ReturnType<typeof buatStore>;

export const dataWarungRepository = {
   transaksi: async <T>(kerja: (store: DataWarungStore) => Promise<T>) => {
      try {
         return await prisma.$transaction((tx) => kerja(buatStore(tx)), {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            timeout: 30_000,
         });
      } catch (error) {
         if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2034'
         ) {
            throw new AppError('Data sedang diproses, coba lagi', 409);
         }
         throw error;
      }
   },
};
