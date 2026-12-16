import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DAFTAR = [
   ['indomie goreng', 'bungkus', 3500, 'dus', 40],
   ['indomie soto', 'bungkus', 3500, 'dus', 40],
   ['aqua 600ml', 'botol', 4000, 'dus', 24],
   ['teh botol', 'botol', 5000, 'krat', 24],
   ['kapal api', 'sachet', 2000, 'renceng', 10],
   ['gula pasir', 'kg', 18000, 'karung', 50],
   ['minyak goreng', 'liter', 19000, 'dus', 12],
   ['telur', 'butir', 2500, 'papan', 30],
   ['beras', 'kg', 15000, 'karung', 25],
   ['sabun mandi', 'batang', 4000, 'pak', 12],
] as const;

async function main() {
   for (const [nama, satuanDasar, hargaJual, satuan, isi] of DAFTAR) {
      const ada = await prisma.barang.findFirst({
         where: { nama: { equals: nama, mode: 'insensitive' } },
      });
      if (ada) continue;

      await prisma.barang.create({
         data: {
            nama,
            satuanDasar,
            hargaJual,
            konversi: { create: [{ satuan, isi }] },
         },
      });
   }
   console.log(`Seed selesai: ${DAFTAR.length} barang contoh`);
}

main()
   .catch((error) => {
      console.error(error);
      process.exit(1);
   })
   .finally(() => prisma.$disconnect());
