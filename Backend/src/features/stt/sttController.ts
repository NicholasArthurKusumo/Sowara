import type { NextFunction, Request, Response } from 'express';
import { getSttApiKey, transcribeAudio } from '@/features/stt/sttService.js';
import { AppError } from '@/utils/appError.js';

export const requireSttConfig = (
   _req: Request,
   _res: Response,
   next: NextFunction,
) => {
   getSttApiKey();
   next();
};

export const transcribe = async (req: Request, res: Response) => {
   if (!req.file) {
      throw new AppError('Field "audio" berisi berkas wajib ada', 400);
   }

   res.status(200).json(await transcribeAudio(req.file, getSttApiKey()));
};
