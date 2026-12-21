import express from 'express';
import type { Router } from 'express';
import { hapus } from '@/features/dataWarung/dataWarungController.js';

const router: Router = express.Router();

router.delete('/', hapus);

export default router;
