import 'dotenv/config';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { bandingkanNama, jumlahSelisih } from './perbandingan.js';

const prisma = new PrismaClient();
const SUMBER = resolve(
   dirname(fileURLToPath(import.meta.url)),
   '../../../Frontend/src/services/katalog.js',
);

async function main() {
   const { KATALOG } = (await import(pathToFileURL(SUMBER).href)) as {
      KATALOG: { nama: string }[];
   };
   const db = (await prisma.barang.findMany({ select: { nama: true } })).map(
      (b) => b.nama,
   );
   const hasil = bandingkanNama(
      KATALOG.map((k) => k.nama),
      db,
   );

   console.log(`Katalog: ${KATALOG.length} | Database: ${db.length}`);
   console.log(`Hilang di database: ${hasil.hilang.length}`);
   hasil.hilang.forEach((n) => console.log(`  - ${n}`));
   console.log(`Lebih di database: ${hasil.lebih.length}`);
   hasil.lebih.forEach((n) => console.log(`  - ${n}`));
   console.log(`Nama tidak sama persis: ${hasil.salahNama.length}`);
   hasil.salahNama.forEach((n) =>
      console.log(`  - katalog "${n.katalog}" vs database "${n.db}"`),
   );

   if (jumlahSelisih(hasil) > 0) process.exitCode = 1;
}

main()
   .catch((error) => {
      console.error(error);
      process.exit(1);
   })
   .finally(() => prisma.$disconnect());
