import type { Request, Response } from 'express';
import { z } from 'zod';
import { getPrediksi } from '@/features/prediksi/prediksiService.js';

const querySchema = z.object({
   sumber: z.enum(['app', 'simulasi']).optional(),
});

export const prediksi = async (req: Request, res: Response) => {
   const { sumber } = querySchema.parse(req.query);
   res.status(200).json(await getPrediksi(sumber));
};
