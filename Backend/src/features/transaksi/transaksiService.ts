import { prisma } from '@/config/prisma.js';
import { AppError } from '@/utils/appError.js';

export type CreateTransaksiInput = {
   barangId: number;
   jenis: 'terjual' | 'masuk';
   jumlah: number;
   satuan?: string;
   bonus: number;
};

export const listTransaksi = (limit: number) =>
   prisma.transaksi.findMany({
      orderBy: { waktu: 'desc' },
      take: limit,
      include: { barang: { select: { nama: true } } },
   });

// Versi minimal: konversi satuan + stok. Logika lengkap (fuzzy match, habis, batal) milik backend Arthur.
export const createTransaksi = (input: CreateTransaksiInput) =>
   prisma.$transaction(async (tx) => {
      const barang = await tx.barang.findUnique({
         where: { id: input.barangId },
         include: { konversi: true },
      });
      if (!barang) throw new AppError('Barang tidak ditemukan', 404);

      const satuan = (input.satuan ?? barang.satuanDasar).toLowerCase();
      let isi = 1;
      if (satuan !== barang.satuanDasar.toLowerCase()) {
         const konversi = barang.konversi.find((k) => k.satuan.toLowerCase() === satuan);
         if (!konversi) {
            throw new AppError(`Isi ${satuan} untuk ${barang.nama} belum diisi`, 422);
         }
         isi = konversi.isi;
      }

      const jumlahDasar = Math.round(input.jumlah * isi);
      const terjual = input.jenis === 'terjual';
      const bonus = terjual ? input.bonus : 0;

      const transaksi = await tx.transaksi.create({
         data: {
            barangId: barang.id,
            jenis: input.jenis,
            jumlahAsli: input.jumlah,
            satuan,
            jumlahDasar,
            hargaSatuan: barang.hargaJual,
            total: terjual ? jumlahDasar * barang.hargaJual : 0,
            bonus,
         },
      });

      await tx.barang.update({
         where: { id: barang.id },
         data: { stok: { increment: terjual ? -(jumlahDasar + bonus) : jumlahDasar } },
      });

      return transaksi;
   });
