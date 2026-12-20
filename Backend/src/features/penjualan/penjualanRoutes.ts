import express from 'express';
import type { Router } from 'express';
import { daftar, ringkasan } from '@/features/penjualan/penjualanController.js';

const router: Router = express.Router();

router.get('/', daftar);
router.get('/ringkasan', ringkasan);

export default router;
