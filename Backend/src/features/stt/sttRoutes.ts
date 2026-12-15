import express from 'express';
import type { Router } from 'express';
import { requireSttConfig, transcribe } from '@/features/stt/sttController.js';
import { uploadAudio } from '@/features/stt/sttUpload.js';

const router: Router = express.Router();

router.post('/transcribe', requireSttConfig, uploadAudio, transcribe);

export default router;
