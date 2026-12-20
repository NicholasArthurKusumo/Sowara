import { transaksiHarianRepository } from '@/features/transaksiHarian/transaksiHarianRepository.js';
import { formatWaktu, keTanggal, tanggalWib } from '@/utils/waktu.js';

type Kelompok = {
   nomor: number;
   kelompokId: string | null;
   waktu: string;
   ids: number[];
};

export const transaksiHarian = async (tanggal = tanggalWib()) => {
   const baris = await transaksiHarianRepository.pada(keTanggal(tanggal));
   const kelompok = new Map<string | number, Kelompok>();
   const data = [];

   for (const b of baris) {
      const kunci = b.kelompokId ?? b.id;
      let grup = kelompok.get(kunci);
      if (!grup) {
         grup = {
            nomor: kelompok.size + 1,
            kelompokId: b.kelompokId,
            waktu: formatWaktu(b.waktu),
            ids: [],
         };
         kelompok.set(kunci, grup);
      }
      grup.ids.push(b.id);
      if (b.status !== 'tersimpan') continue;

      data.push({
         id: b.id,
         kelompokId: b.kelompokId,
         nomor: grup.nomor,
         barang_id: b.barangId,
         barang_nama: b.barang?.nama ?? b.barangMentah,
         jumlah: Number(b.jumlah),
         satuan: b.satuan,
         jenis: b.jenis,
         waktu: formatWaktu(b.waktu),
         hargaSatuan: b.total === null ? null : b.hargaSatuan,
         total: b.total,
      });
   }

   return { data, kelompok: [...kelompok.values()] };
};
