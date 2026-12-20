import type { Request, Response } from 'express';
import { penjualanSchema } from '@/features/penjualan/penjualanSchema.js';
import { transaksiHarian } from '@/features/transaksiHarian/transaksiHarianService.js';

export const daftar = async (req: Request, res: Response) => {
   const { tanggal } = penjualanSchema.parse(req.query);
   res.status(200).json(await transaksiHarian(tanggal));
};
