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
