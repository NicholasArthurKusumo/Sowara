import type { Request, Response } from 'express';
import { z } from 'zod';
import { createTransaksi, listTransaksi } from '@/features/transaksi/transaksiService.js';

const listSchema = z.object({
   limit: z.coerce.number().int().min(1).max(200).default(50),
});

const createSchema = z.object({
   barangId: z.number().int().positive(),
   jenis: z.enum(['terjual', 'masuk']),
   jumlah: z.number().positive(),
   satuan: z.string().trim().min(1).optional(),
   bonus: z.number().int().min(0).default(0),
});

export const list = async (req: Request, res: Response) => {
   const { limit } = listSchema.parse(req.query);
   res.status(200).json(await listTransaksi(limit));
};

export const create = async (req: Request, res: Response) => {
   const input = createSchema.parse(req.body);
   res.status(201).json(await createTransaksi(input));
};
