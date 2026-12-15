import type { Request, Response } from 'express';
import { barangSchema } from '@/features/barang/barangSchema.js';
import { daftarBarang, tambahBarang } from '@/features/barang/barangService.js';

export const daftar = async (_req: Request, res: Response) => {
   res.status(200).json({ data: await daftarBarang() });
};

export const tambah = async (req: Request, res: Response) => {
   const input = barangSchema.parse(req.body);
   res.status(201).json({ data: await tambahBarang(input) });
};
