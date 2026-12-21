import type { Request, Response } from 'express';
import { hapusDataTransaksi } from '@/features/dataWarung/dataWarungService.js';

export const hapus = async (_req: Request, res: Response) => {
   res.status(200).json({ data: await hapusDataTransaksi() });
};
