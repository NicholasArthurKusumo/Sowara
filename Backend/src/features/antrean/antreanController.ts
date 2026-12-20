import type { Request, Response } from 'express';
import {
   idSchema,
   kelompokSchema,
   konfirmasiSchema,
   tambahSchema,
   ubahSchema,
} from '@/features/antrean/antreanSchema.js';
import {
   daftarAntrean,
   hapusAntrean,
   hapusKelompokAntrean,
   konfirmasiAntrean,
   tambahAntrean,
   ubahAntrean,
} from '@/features/antrean/antreanService.js';

export const tambah = async (req: Request, res: Response) => {
   const { transaksi, kelompokId } = tambahSchema.parse(req.body);
   res.status(201).json({
      data: await tambahAntrean(transaksi, kelompokId),
   });
};

export const daftar = async (_req: Request, res: Response) => {
   res.status(200).json({ data: await daftarAntrean() });
};

export const ubah = async (req: Request, res: Response) => {
   const { id } = idSchema.parse(req.params);
   const input = ubahSchema.parse(req.body);
   res.status(200).json({ data: await ubahAntrean(id, input) });
};

export const hapus = async (req: Request, res: Response) => {
   const { id } = idSchema.parse(req.params);
   await hapusAntrean(id);
   res.status(204).end();
};

export const hapusKelompok = async (req: Request, res: Response) => {
   const { kelompokId } = kelompokSchema.parse(req.params);
   await hapusKelompokAntrean(kelompokId);
   res.status(204).end();
};

export const konfirmasi = async (req: Request, res: Response) => {
   const input = konfirmasiSchema.parse(req.body);
   res.status(200).json({ data: await konfirmasiAntrean(input) });
};
