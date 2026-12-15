import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '@/utils/appError.js';

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

const upload = multer({
   storage: multer.memoryStorage(),
   limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 5 },
   fileFilter: (_req, file, callback) => {
      if (!file.mimetype.startsWith('audio/')) {
         callback(new AppError('Tipe berkas harus audio', 415));
         return;
      }

      callback(null, true);
   },
}).single('audio');

export const uploadAudio = (
   req: Request,
   res: Response,
   next: NextFunction,
) => {
   upload(req, res, (error: unknown) => {
      if (!error || error instanceof AppError) {
         next(error);
         return;
      }

      if (
         error instanceof multer.MulterError &&
         error.code === 'LIMIT_FILE_SIZE'
      ) {
         next(new AppError('Berkas audio melebihi batas 5 MB', 413));
         return;
      }

      next(new AppError('Unggahan tidak valid', 400));
   });
};
