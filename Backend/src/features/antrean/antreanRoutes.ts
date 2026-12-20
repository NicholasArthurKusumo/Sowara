import express from 'express';
import type { Router } from 'express';
import {
   daftar,
   hapus,
   hapusKelompok,
   konfirmasi,
   tambah,
   ubah,
} from '@/features/antrean/antreanController.js';

const router: Router = express.Router();

router.post('/', tambah);
router.get('/', daftar);
router.post('/konfirmasi', konfirmasi);
router.patch('/:id', ubah);
router.delete('/:id', hapus);
router.delete('/kelompok/:kelompokId', hapusKelompok);

export default router;
