import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma.js';
import type {
   BarisBaru,
   BarisTransaksi,
   CariTersimpan,
   PerubahanBaris,
} from '@/features/antrean/antreanTypes.js';
import { AppError } from '@/utils/appError.js';

const denganBarang = { barang: { include: { konversi: true } } } as const;
const antre = { status: 'belum_dikonfirmasi' } as const;

const buatStore = (db: Prisma.TransactionClient) => ({
   antrean: (filter: { ids?: number[]; kelompokId?: string; tanggal?: Date }) =>
      db.transaksi.findMany({
         where: {
            ...antre,
            ...(filter.ids ? { id: { in: filter.ids } } : {}),
            ...(filter.kelompokId ? { kelompokId: filter.kelompokId } : {}),
            ...(filter.tanggal ? { tanggal: filter.tanggal } : {}),
         },
         include: denganBarang,
         orderBy: [{ waktu: 'asc' }, { id: 'asc' }],
      }) as Promise<BarisTransaksi[]>,

   cariTersimpan: ({
      sebelum,
      jenis,
      barangId,
      jumlah,
      satuan,
   }: CariTersimpan) =>
      db.transaksi.findFirst({
         where: {
            status: 'tersimpan',
            jenis: { in: jenis },
            barangId,
            jumlah,
            satuan: satuan
               ? { equals: satuan, mode: 'insensitive' }
               : undefined,
            OR: [
               { waktu: { lt: sebelum.waktu } },
               { waktu: sebelum.waktu, id: { lt: sebelum.id } },
            ],
         },
         include: denganBarang,
         orderBy: [{ waktu: 'desc' }, { id: 'desc' }],
      }) as Promise<BarisTransaksi | null>,

   stok: async (barangId: number) => {
      const baris = await db.stokBarang.findUnique({ where: { barangId } });
      return Number(baris?.stok ?? 0);
   },
   merek: (barangId: number, merekId: string) =>
      db.stokMerek.findUnique({
         where: { barangId_merekId: { barangId, merekId } },
      }),

   buatMerek: (barangId: number, merekId: string) =>
      db.stokMerek.create({ data: { barangId, merekId, stok: 0 } }),

   ubahMerek: async (id: number, delta: Prisma.Decimal) => {
      await db.stokMerek.update({
         where: { id },
         data: { stok: { increment: delta } },
      });
   },

   ubah: async (id: number, data: PerubahanBaris) => {
      await db.transaksi.update({ where: { id }, data });
   },
});

export type AntreanStore = ReturnType<typeof buatStore>;

export const antreanRepository = {
   daftarBarang: () =>
      prisma.barang.findMany({
         include: { konversi: true },
         orderBy: { nama: 'asc' },
      }),

   tambah: (data: BarisBaru[]) =>
      prisma.transaksi.createManyAndReturn({
         data: data.map((baris) => ({
            ...baris,
            status: 'belum_dikonfirmasi' as const,
         })),
         include: { barang: true },
      }),

   semua: () =>
      prisma.transaksi.findMany({
         where: antre,
         include: denganBarang,
      }) as Promise<BarisTransaksi[]>,

   cari: (id: number) =>
      prisma.transaksi.findFirst({
         where: { id, ...antre },
         include: denganBarang,
      }) as Promise<BarisTransaksi | null>,

   ubah: (id: number, data: PerubahanBaris) =>
      prisma.transaksi.update({
         where: { id, ...antre },
         data,
         include: denganBarang,
      }) as Promise<BarisTransaksi>,

   hapus: async (id: number) => {
      const { count } = await prisma.transaksi.deleteMany({
         where: { id, ...antre },
      });
      return count;
   },

   hapusKelompok: async (kelompokId: string) => {
      const { count } = await prisma.transaksi.deleteMany({
         where: { kelompokId, ...antre },
      });
      return count;
   },

   transaksi: async <T>(kerja: (store: AntreanStore) => Promise<T>) => {
      try {
         return await prisma.$transaction((tx) => kerja(buatStore(tx)), {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            timeout: 20_000,
         });
      } catch (error) {
         if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2034'
         ) {
            throw new AppError('Antrean sedang diproses, coba lagi', 409);
         }
         throw error;
      }
   },
};
