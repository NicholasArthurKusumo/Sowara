import express from 'express';
import type { Router } from 'express';
import { daftar } from '@/features/penjualan/penjualanController.js';

const router: Router = express.Router();

router.get('/', daftar);

export default router;
