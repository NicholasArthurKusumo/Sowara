import express from 'express';
import type { Router } from 'express';
import { ekstrak } from '@/features/ekstraksi/ekstraksiController.js';

const router: Router = express.Router();

router.post('/', ekstrak);

export default router;
