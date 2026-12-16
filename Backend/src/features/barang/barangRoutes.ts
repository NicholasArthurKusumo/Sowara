import express from 'express';
import type { Router } from 'express';
import {
   daftar,
   tambah,
   ubahStokMerek,
} from '@/features/barang/barangController.js';

const router: Router = express.Router();

router.get('/', daftar);
router.post('/', tambah);
router.put('/:id/stok-merek', ubahStokMerek);

export default router;