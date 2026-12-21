import type { Request, Response } from 'express';
import {
   barangSchema,
   idBarangSchema,
   riwayatQuerySchema,
   stokMerekSchema,
   ubahBarangSchema,
} from '@/features/barang/barangSchema.js';
import {
   daftarBarang,
   tambahBarang,
   ubahBarang,
} from '@/features/barang/barangService.js';
import { riwayatBarang } from '@/features/barang/riwayatService.js';
import { aturStokMerek } from '@/features/barang/stokMerekService.js';

export const daftar = async (_req: Request, res: Response) => {
   res.status(200).json({ data: await daftarBarang() });
};

export const tambah = async (req: Request, res: Response) => {
   const input = barangSchema.parse(req.body);
   res.status(201).json({ data: await tambahBarang(input) });
};

export const ubahStokMerek = async (req: Request, res: Response) => {
   const { id } = idBarangSchema.parse(req.params);
   const input = stokMerekSchema.parse(req.body);
   const hasil = await aturStokMerek(id, input);
   res.status(200).json({
      data: hasil.map((r) => ({ merek_id: r.merekId, stok: Number(r.stok) })),
   });
};

export const ubah = async (req: Request, res: Response) => {
   const { id } = idBarangSchema.parse(req.params);
   const input = ubahBarangSchema.parse(req.body);
   res.status(200).json({ data: await ubahBarang(id, input) });
};

export const riwayat = async (req: Request, res: Response) => {
   const { id } = idBarangSchema.parse(req.params);
   const { rentang } = riwayatQuerySchema.parse(req.query);
   res.status(200).json({ data: await riwayatBarang(id, rentang) });
};
