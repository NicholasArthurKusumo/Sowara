import type { Request, Response } from 'express';
import { ekstraksiSchema } from '@/features/ekstraksi/ekstraksiSchema.js';
import { ekstrakTransaksi } from '@/features/ekstraksi/ekstraksiService.js';

export const ekstrak = async (req: Request, res: Response) => {
   const { teks } = ekstraksiSchema.parse(req.body);
   res.status(200).json({ data: await ekstrakTransaksi(teks) });
};
