import express from 'express';
import type { Request, Response, Router } from 'express';
import sttRoutes from '@/features/stt/sttRoutes.js';
import antreanRoutes from '@/features/antrean/antreanRoutes.js';
import barangRoutes from '@/features/barang/barangRoutes.js';
import penjualanRoutes from '@/features/penjualan/penjualanRoutes.js';
import ekstraksiRoutes from '@/features/ekstraksi/ekstraksiRoutes.js';
import transaksiHarianRoutes from '@/features/transaksiHarian/transaksiHarianRoutes.js';
import dataWarungRoutes from '@/features/dataWarung/dataWarungRoutes.js';
import prediksiRoutes from '@/features/prediksi/prediksiRoutes.js';

const router: Router = express.Router();

router.get('/health', (_req: Request, res: Response) => {
   res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
   });
});

router.use('/stt', sttRoutes);
router.use('/antrean', antreanRoutes);
router.use('/barang', barangRoutes);
router.use('/penjualan', penjualanRoutes);
router.use('/ekstraksi', ekstraksiRoutes);
router.use('/transaksi-harian', transaksiHarianRoutes);
router.use('/data-transaksi', dataWarungRoutes);
router.use('/prediksi', prediksiRoutes);

export default router;
