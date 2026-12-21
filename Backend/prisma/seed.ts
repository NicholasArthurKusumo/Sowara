import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import {
   bangunRiwayat,
   PREFIKS_KELOMPOK,
   TANPA_MEREK,
   type BarangSeed,
} from './seed/riwayat.js';

const prisma = new PrismaClient();

const KATALOG: BarangSeed[] = JSON.parse(
   readFileSync(
      resolve(
         dirname(fileURLToPath(import.meta.url)),
         'seed/katalog.generated.json',
      ),
      'utf8',
   ),
);

const sekarangWib = () => {
   const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
   return {
      hariIni: wib.toISOString().slice(0, 10),
      menit: wib.getUTCHours() * 60 + wib.getUTCMinutes(),
   };
};

const tanggalUtc = (tanggal: string) => new Date(`${tanggal}T00:00:00Z`);
const waktuUtc = (tanggal: string, jam: number, menit: number) =>
   new Date(tanggalUtc(tanggal).getTime() + (jam * 60 + menit) * 60 * 1000);

async function seedBarang() {
   const id = new Map<string, number>();
   for (const barang of KATALOG) {
      const ada = await prisma.barang.findFirst({
         where: { nama: { equals: barang.nama, mode: 'insensitive' } },
      });
      const data = {
         nama: barang.nama,
         hargaJual: barang.hargaJual,
         hargaBeli: barang.hargaBeli,
      };
      const baris = ada
         ? await prisma.barang.update({ where: { id: ada.id }, data })
         : await prisma.barang.create({
              data: { ...data, satuanDasar: barang.satuan },
           });
      id.set(barang.nama, baris.id);
   }
   return id;
}

async function seedRiwayat(id: Map<string, number>) {
   const sudah = await prisma.transaksi.count({
      where: { kelompokId: { startsWith: PREFIKS_KELOMPOK } },
   });
   const { hariIni, menit } = sekarangWib();
   const riwayat = bangunRiwayat(KATALOG, hariIni, menit);

   if (sudah > 0) {
      for (const s of riwayat.stokMerek) {
         const barangId = id.get(s.nama)!;
         const merekId = s.merek;
         const ada = await prisma.stokMerek.findUnique({
            where: { barangId_merekId: { barangId, merekId } },
         });
         if (!ada) {
            await prisma.stokMerek.create({
               data: { barangId, merekId, stok: s.stok },
            });
         }
      }
      return { transaksi: 0, dilewati: true };
   }

   const satuan = new Map(KATALOG.map((b) => [b.nama, b.satuan]));
   const awal = new Map<string, number>();
   for (const s of riwayat.stokMerek) {
      awal.set(s.nama, (awal.get(s.nama) ?? 0) + s.awal);
   }
   const hariPertama = riwayat.baris[0].tanggal;

   await prisma.$transaction(async (tx) => {
      await tx.transaksi.createMany({
         data: [...awal.entries()]
            .filter(([, jumlah]) => jumlah > 0)
            .map(([nama, jumlah]) => ({
               barangId: id.get(nama)!,
               barangMentah: nama.toLowerCase(),
               jenis: 'penyesuaian' as const,
               jumlah,
               satuan: satuan.get(nama)!,
               jumlahDasar: jumlah,
               hargaSatuan: 0,
               total: 0,
               status: 'tersimpan' as const,
               catatan: 'saldo awal seed',
               tanggal: tanggalUtc(hariPertama),
               waktu: waktuUtc(hariPertama, 5, 0),
               kelompokId: `${PREFIKS_KELOMPOK}awal`,
            })),
      });

      await tx.transaksi.createMany({
         data: riwayat.baris.map((b) => ({
            barangId: id.get(b.nama)!,
            barangMentah: b.nama.toLowerCase(),
            jenis: b.jenis,
            jumlah: b.jumlah,
            satuan: satuan.get(b.nama)!,
            jumlahDasar: b.jumlah,
            hargaSatuan: b.hargaSatuan,
            total: b.total,
            status: 'tersimpan' as const,
            catatan: '',
            tanggal: tanggalUtc(b.tanggal),
            waktu: waktuUtc(b.tanggal, b.jam, b.menit),
            merekId: b.merek,
            merekNama: b.merek,
            kelompokId: b.kelompokId,
         })),
      });

      for (const s of riwayat.stokMerek) {
         const barangId = id.get(s.nama)!;
         await tx.stokMerek.upsert({
            where: { barangId_merekId: { barangId, merekId: s.merek } },
            update: { stok: s.stok },
            create: { barangId, merekId: s.merek, stok: s.stok },
         });
      }
   }, { maxWait: 10_000, timeout: 120_000 });

   return { transaksi: riwayat.baris.length, dilewati: false };
}

async function main() {
   const id = await seedBarang();
   const hasil = await seedRiwayat(id);
   const merek = KATALOG.reduce((n, b) => n + b.merek.length, 0);
   console.log(
      `Seed selesai: ${KATALOG.length} barang, ${merek} merek (termasuk '${TANPA_MEREK}'), ` +
         (hasil.dilewati
            ? 'riwayat sudah ada, dilewati'
            : `${hasil.transaksi} transaksi terkonfirmasi`),
   );
}

main()
   .catch((error) => {
      console.error(error);
      process.exit(1);
   })
   .finally(() => prisma.$disconnect());
