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

export const idBarangSchema = z.object({
   id: z.coerce.number().int().positive().max(2_147_483_647),
});

export const stokMerekSchema = z
   .array(
      z.object({
         merek_id: z.string().trim().min(1).max(100),
         stok: z.number().finite().min(-1_000_000).max(1_000_000),
      }),
   )
   .min(1)
   .max(200);

export type BarangInput = z.infer<typeof barangSchema>;