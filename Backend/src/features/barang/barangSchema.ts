import { z } from 'zod';

const hargaBeli = z
   .number()
   .int('Harga beli harus bilangan bulat')
   .min(0, 'Harga beli tidak boleh negatif')
   .max(1_000_000_000)
   .nullable()
   .optional();

export const barangSchema = z.object({
   nama: z.string().trim().min(1, 'Nama wajib diisi').max(100),
   satuan: z.string().trim().min(1, 'Satuan wajib diisi').max(30),
   harga: z
      .number()
      .int('Harga harus bilangan bulat')
      .min(0, 'Harga tidak boleh negatif')
      .max(1_000_000_000),
   hargaBeli,
});

export const ubahBarangSchema = z
   .object({ harga: barangSchema.shape.harga.optional(), hargaBeli })
   .strict()
   .refine((body) => Object.keys(body).length > 0, {
      message: 'Isi minimal satu dari harga atau hargaBeli',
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

export const RENTANG_RIWAYAT = ['hari', 'minggu', 'bulan'] as const;

export const riwayatQuerySchema = z.object({
   rentang: z.enum(RENTANG_RIWAYAT).default('minggu'),
});

export type BarangInput = z.infer<typeof barangSchema>;

export type UbahBarangInput = z.infer<typeof ubahBarangSchema>;
