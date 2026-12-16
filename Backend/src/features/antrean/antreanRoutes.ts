import express from 'express';
import type { Router } from 'express';
import {
   daftar,
   hapus,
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

export default router;
