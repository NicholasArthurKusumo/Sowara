import { dataWarungRepository } from '@/features/dataWarung/dataWarungRepository.js';

export const hapusDataTransaksi = () =>
   dataWarungRepository.transaksi(async (store) => {
      const stok = await store.stokPerBarang();
      const transaksiDihapus = await store.hapusTransaksi();
      const saldoAwalDicatat = await store.catatSaldoAwal(
         stok.filter((s) => !s.stok.isZero()),
      );
      return { transaksiDihapus, saldoAwalDicatat };
   });
