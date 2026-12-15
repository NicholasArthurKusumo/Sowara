import { AppError } from '@/utils/appError.js';

const DEFAULT_STT_URL = 'http://127.0.0.1:8001';
const STT_TIMEOUT_MS = 30_000;
const PASSTHROUGH_ERRORS: Record<number, string> = {
   400: 'Audio tidak bisa dibaca oleh layanan STT',
   413: 'Berkas audio terlalu besar',
};

export const getSttApiKey = () => {
   const apiKey = process.env.STT_API_KEY?.trim();

   if (!apiKey) {
      throw new AppError('STT_API_KEY belum diisi di environment server', 500);
   }

   return apiKey;
};

const requestStt = async (file: Express.Multer.File, apiKey: string) => {
   const baseUrl = (process.env.STT_URL || DEFAULT_STT_URL).replace(/\/+$/, '');
   const form = new FormData();

   form.append(
      'audio',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname,
   );

   try {
      const response = await fetch(`${baseUrl}/transcribe`, {
         method: 'POST',
         headers: { 'X-API-Key': apiKey },
         body: form,
         signal: AbortSignal.timeout(STT_TIMEOUT_MS),
      });

      return { status: response.status, body: await response.text() };
   } catch {
      throw new AppError('Layanan STT tidak tersedia', 503);
   }
};

export const transcribeAudio = async (
   file: Express.Multer.File,
   apiKey: string,
): Promise<unknown> => {
   const { status, body } = await requestStt(file, apiKey);

   if (status === 401 || status === 403) {
      throw new AppError('Layanan STT menolak kredensial server', 502);
   }

   if (PASSTHROUGH_ERRORS[status]) {
      throw new AppError(PASSTHROUGH_ERRORS[status], status);
   }

   if (status !== 200) {
      throw new AppError('Layanan STT mengalami kesalahan', 502);
   }

   try {
      return JSON.parse(body);
   } catch {
      throw new AppError('Respons layanan STT tidak valid', 502);
   }
};
