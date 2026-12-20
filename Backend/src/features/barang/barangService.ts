import { barangRepository } from '@/features/barang/barangRepository.js';
import type {
   BarangInput,
   UbahBarangInput,
} from '@/features/barang/barangSchema.js';
import { AppError } from '@/utils/appError.js';

type Barang = {
   id: number;
   nama: string;
   satuanDasar: string;
   hargaJual: number;
   hargaBeli: number | null;
   stokMerek?: { merekId: string; stok: unknown }[];
};

const tampilkan = (barang: Barang, stok: number) => ({
   id: barang.id,
   nama: barang.nama,
   satuan: barang.satuanDasar,
   harga: barang.hargaJual,
   hargaBeli: barang.hargaBeli,
   stok,
});

export const daftarBarang = async () => {
   const [barang, stok] = await Promise.all([
      barangRepository.daftar(),
      barangRepository.stok(),
   ]);
   const perBarang = new Map(stok.map((s) => [s.barangId, Number(s.stok)]));
   return barang.map((b) => ({
      ...tampilkan(b, perBarang.get(b.id) ?? 0),
      stok_merek: (b.stokMerek ?? []).map((m) => ({
         merek_id: m.merekId,
         stok: Number(m.stok),
      })),
   }));
};

export const tambahBarang = async (input: BarangInput) => {
   const bentrok = () => new AppError('Nama barang sudah ada', 409);
   if (await barangRepository.cariNama(input.nama)) throw bentrok();

   const barang = await barangRepository.buat(input);
   if (!barang) throw bentrok();
   return tampilkan(barang, 0);
};

export const ubahBarang = async (id: number, input: UbahBarangInput) => {
   const barang = await barangRepository.ubah(id, input);
   if (!barang) throw new AppError('Barang tidak ditemukan', 404);

   const stok = await barangRepository.stok();
   return tampilkan(
      barang,
      Number(stok.find((s) => s.barangId === id)?.stok ?? 0),
   );
};
