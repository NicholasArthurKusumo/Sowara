import { z } from 'zod';

export const barangSchema = z.object({
   nama: z.string().trim().min(1, 'Nama wajib diisi').max(100),
   satuan: z.string().trim().min(1, 'Satuan wajib diisi').max(30),
   harga: z
      .number()
      .int('Harga harus bilangan bulat')
      .min(0, 'Harga tidak boleh negatif')
      .max(1_000_000_000),
});

export type BarangInput = z.infer<typeof barangSchema>;
