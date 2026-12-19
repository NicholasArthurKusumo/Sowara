import express from 'express';
import type { Router } from 'express';
import { create, list } from '@/features/transaksi/transaksiController.js';

const router: Router = express.Router();

router.get('/', list);
router.post('/', create);

export default router;
