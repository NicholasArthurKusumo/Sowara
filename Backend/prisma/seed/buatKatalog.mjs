import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const folder = dirname(fileURLToPath(import.meta.url));
const SUMBER = resolve(folder, '../../../Frontend/src/services/katalog.js');
const TUJUAN = resolve(folder, 'katalog.generated.json');
const HARGA = resolve(folder, 'harga.json');

export const TANPA_MEREK = 'Tanpa Merek';

export const bangunKatalog = (katalog, harga) => {
   const tanpaHarga = katalog.filter((k) => !harga[k.produkId]);
   if (tanpaHarga.length) {
      throw new Error(
         `Harga belum ada untuk: ${tanpaHarga.map((k) => k.produkId).join(', ')}`,
      );
   }
   const tidakDikenal = Object.keys(harga).filter(
      (id) => !katalog.some((k) => k.produkId === id),
   );
   if (tidakDikenal.length) {
      throw new Error(`Harga untuk produk di luar katalog: ${tidakDikenal.join(', ')}`);
   }

   return katalog.map((k) => {
      const { jual, beli } = harga[k.produkId];
      return {
         produkId: k.produkId,
         nama: k.nama,
         satuan: k.satuan,
         hargaJual: jual,
         hargaBeli: beli,
         merek: k.merek.length ? k.merek.map((m) => m.nama) : [TANPA_MEREK],
      };
   });
};

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
   const { KATALOG } = await import(pathToFileURL(SUMBER).href);
   const harga = JSON.parse(readFileSync(HARGA, 'utf8'));
   const hasil = bangunKatalog(KATALOG, harga);
   writeFileSync(TUJUAN, `${JSON.stringify(hasil, null, 2)}\n`);
   console.log(`katalog.generated.json: ${hasil.length} barang`);
}
