import express from 'express';
import type { Router } from 'express';
import { prediksi } from '@/features/prediksi/prediksiController.js';

const router: Router = express.Router();

router.get('/', prediksi);

export default router;
