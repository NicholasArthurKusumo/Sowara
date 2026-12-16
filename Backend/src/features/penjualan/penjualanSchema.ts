import { z } from 'zod';

const SALAH = 'Tanggal harus berformat YYYY-MM-DD';

export const penjualanSchema = z.object({
   tanggal: z
      .string({ invalid_type_error: SALAH })
      .regex(/^\d{4}-\d{2}-\d{2}$/, SALAH)
      .refine((teks) => {
         const tanggal = new Date(`${teks}T00:00:00.000Z`);
         return (
            !Number.isNaN(tanggal.getTime()) &&
            tanggal.toISOString().startsWith(teks)
         );
      }, SALAH)
      .optional(),
});
