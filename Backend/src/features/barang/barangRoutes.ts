import express from 'express';
import type { Router } from 'express';
import {
   daftar,
   riwayat,
   tambah,
   ubah,
   ubahStokMerek,
} from '@/features/barang/barangController.js';

const router: Router = express.Router();

router.get('/', daftar);
router.post('/', tambah);
router.patch('/:id', ubah);
router.get('/:id/riwayat', riwayat);
router.put('/:id/stok-merek', ubahStokMerek);

export default router;