import { z } from 'zod';

const teks = z.string().trim().min(1).max(100);
const angka = z.number().finite().min(0).max(1_000_000);
const id = z.number().int().positive().max(2_147_483_647);
const kelompokId = z.string().trim().min(1).max(64);

export const tambahSchema = z.object({
   kelompokId: kelompokId.optional(),
   transaksi: z
      .array(
         z.object({
            barang: teks.nullable(),
            jumlah: angka.nullable(),
            satuan: teks.nullable(),
            jenis: z.enum([
               'terjual',
               'masuk',
               'habis',
               'ubah_jumlah',
               'batal',
            ]),
            bonus: angka,
            target: teks.nullable(),
            catatan: z.string().trim().max(500),
            merek_id: teks.nullable().default(null),
            merek_nama: teks.nullable().default(null),
         }),
      )
      .min(1, 'Transaksi tidak boleh kosong')
      .max(50, 'Maksimal 50 transaksi sekali kirim'),
});

export const ubahSchema = z
   .object({
      barang_id: id.optional(),
      jumlah: angka.optional(),
      satuan: teks.optional(),
      jenis: z.enum(['terjual', 'masuk']).optional(),
   })
   .strict()
   .refine((body) => Object.keys(body).length > 0, {
      message: 'Isi minimal satu dari barang_id, jumlah, satuan, atau jenis',
   });

export const konfirmasiSchema = z.union(
   [
      z.object({ ids: z.array(id).min(1).max(200), tambah_stok_merek: z.boolean().optional() }).strict(),
      z.object({ semua_yang_jelas: z.literal(true), tambah_stok_merek: z.boolean().optional() }).strict(),
      z.object({ kelompokId, tambah_stok_merek: z.boolean().optional() }).strict(),
   ],
   {
      errorMap: () => ({
         message: 'Kirim "ids", "kelompokId", atau "semua_yang_jelas": true',
      }),
   },
);

export const kelompokSchema = z.object({ kelompokId });

export const idSchema = z.object({
   id: z.coerce.number().int().positive().max(2_147_483_647),
});

export type TambahInput = z.infer<typeof tambahSchema>['transaksi'][number];
export type UbahInput = z.infer<typeof ubahSchema>;
export type KonfirmasiInput = z.infer<typeof konfirmasiSchema>;
