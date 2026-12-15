import express from 'express';
import type { Router } from 'express';
import { daftar, tambah } from '@/features/barang/barangController.js';

const router: Router = express.Router();

router.get('/', daftar);
router.post('/', tambah);

export default router;
