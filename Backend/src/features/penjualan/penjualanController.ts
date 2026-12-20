import type { Request, Response } from 'express';
import { penjualanSchema } from '@/features/penjualan/penjualanSchema.js';
import {
   daftarPenjualan,
   ringkasanPenjualan,
} from '@/features/penjualan/penjualanService.js';

export const daftar = async (req: Request, res: Response) => {
   const { tanggal } = penjualanSchema.parse(req.query);
   res.status(200).json(await daftarPenjualan(tanggal));
};

export const ringkasan = async (req: Request, res: Response) => {
   const { tanggal } = penjualanSchema.parse(req.query);
   res.status(200).json({ data: await ringkasanPenjualan(tanggal) });
};
