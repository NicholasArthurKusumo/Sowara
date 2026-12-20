import type { StatusTransaksi } from '@prisma/client';
import { penjualanRepository } from '@/features/penjualan/penjualanRepository.js';
import { formatWaktu, keTanggal, tanggalWib } from '@/utils/waktu.js';

export const daftarPenjualan = async (tanggal = tanggalWib()) => {
   const baris = await penjualanRepository.pada(keTanggal(tanggal));
   return {
      data: baris.map((b) => ({
         id: b.id,
         barang_nama: b.barang?.nama ?? null,
         jumlah: Number(b.jumlah),
         satuan: b.satuan,
         waktu: formatWaktu(b.waktu),
      })),
      total_transaksi: baris.length,
   };
};

type BarisRingkasan = {
   id: number;
   kelompokId: string | null;
   status: StatusTransaksi;
};

const hitung = (baris: BarisRingkasan[]) => {
   const kelompok = new Map<string | number, boolean>();
   for (const { id, kelompokId, status } of baris) {
      const kunci = kelompokId ?? id;
      kelompok.set(
         kunci,
         (kelompok.get(kunci) ?? true) && status === 'tersimpan',
      );
   }
   const terkonfirmasi = [...kelompok.values()].filter(Boolean).length;
   return {
      jumlah: kelompok.size,
      terkonfirmasi,
      belum_dikonfirmasi: kelompok.size - terkonfirmasi,
   };
};

export const ringkasanPenjualan = async (tanggal = tanggalWib()) => {
   const baris = await penjualanRepository.ringkasan(keTanggal(tanggal));
   return {
      tanggal,
      total: hitung(baris),
      pembelian: hitung(baris.filter((b) => b.jenis === 'masuk')),
      penjualan: hitung(baris.filter((b) => b.jenis === 'terjual')),
   };
};
