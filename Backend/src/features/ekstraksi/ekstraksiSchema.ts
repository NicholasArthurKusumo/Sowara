import { z } from 'zod';

export const ekstraksiSchema = z.object({
   teks: z
      .string()
      .trim()
      .min(1, 'Teks wajib diisi')
      .max(500, 'Teks maksimal 500 karakter'),
});

export const hasilEkstrakSchema = z.object({
   status: z.enum(['ok', 'perlu_konfirmasi', 'tidak_ada_transaksi']),
   transaksi: z.array(
      z.object({
         barang: z.string().trim().nullable(),
         jumlah: z.number().finite().nullable(),
         satuan: z.string().trim().nullable(),
         jenis: z
            .enum(['terjual', 'masuk', 'habis', 'ubah_jumlah', 'batal'])
            .nullable(),
         bonus: z.number().finite().default(0),
         target: z.string().nullable().default(null),
         catatan: z.string().default(''),
         status: z.string().optional(),
      }),
   ),
});

export type HasilEkstrak = z.infer<typeof hasilEkstrakSchema>;
export type ItemEkstrak = HasilEkstrak['transaksi'][number];
