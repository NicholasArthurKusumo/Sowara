import { ALIAS } from '@/features/ekstraksi/alias.js';
import { ekstraksiRepository } from '@/features/ekstraksi/ekstraksiRepository.js';
import {
   hasilEkstrakSchema,
   type HasilEkstrak,
   type ItemEkstrak,
} from '@/features/ekstraksi/ekstraksiSchema.js';
import {
   cocokkanKata,
   cocokkanNama,
   cocokkanTerdekat,
   cukupPanjang,
   type Kandidat,
} from '@/features/ekstraksi/pencocokan.js';
import { normalisasiTeks } from '@/features/ekstraksi/normalisasi.js';
import { getSttApiKey } from '@/features/stt/sttService.js';
import { AppError } from '@/utils/appError.js';

const DEFAULT_STT_URL = 'http://127.0.0.1:8001';
const EKSTRAK_TIMEOUT_MS = 30_000;

type Barang = { id: number; nama: string; satuanDasar: string };

const requestEkstrak = async (teks: string, apiKey: string) => {
   const baseUrl = (process.env.STT_URL || DEFAULT_STT_URL).replace(/\/+$/, '');

   try {
      const response = await fetch(`${baseUrl}/ekstrak`, {
         method: 'POST',
         headers: {
            'X-API-Key': apiKey,
            'Content-Type': 'application/json',
         },
         body: JSON.stringify({ teks }),
         signal: AbortSignal.timeout(EKSTRAK_TIMEOUT_MS),
      });

      return { status: response.status, body: await response.text() };
   } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
         throw new AppError('Layanan ekstraksi melewati batas waktu', 504);
      }
      throw new AppError('Layanan ekstraksi tidak tersedia', 502);
   }
};

const panggilEkstrak = async (teks: string): Promise<HasilEkstrak> => {
   const { status, body } = await requestEkstrak(teks, getSttApiKey());

   if (status === 401 || status === 403) {
      throw new AppError('Layanan ekstraksi menolak kredensial server', 502);
   }

   if (status !== 200) {
      throw new AppError('Layanan ekstraksi mengalami kesalahan', 502);
   }

   try {
      return hasilEkstrakSchema.parse(JSON.parse(body));
   } catch {
      throw new AppError('Respons layanan ekstraksi tidak valid', 502);
   }
};

const namaDariMerekId = (merekId: string) =>
   merekId.startsWith('M-') ? merekId.slice(2).replace(/-/g, ' ') : null;

const daftarKandidat = async (): Promise<Kandidat<Barang>[]> => {
   const [barang, merek] = await Promise.all([
      ekstraksiRepository.daftarBarang(),
      ekstraksiRepository.daftarMerek(),
   ]);

   return barang.map((b) => ({
      barang: b,
      nama: [
         b.nama,
         ...b.stokMerek.map((m) => namaDariMerekId(m.merekId)),
         ...merek.filter((m) => m.barangId === b.id).map((m) => m.merekNama),
      ].filter((nama): nama is string => nama !== null),
   }));
};

const lengkapi = (
   item: ItemEkstrak,
   kandidat: Kandidat<Barang>[],
   perluDariEkstraktor: boolean,
) => {
   const alasan: string[] = [];
   let barang: Barang | null = null;

   if (item.barang) {
      const alias = ALIAS[item.barang.toLowerCase().replace(/\s+/g, ' ')];
      const langsung = alias ? cocokkanNama(item.barang, kandidat) : null;
      const pakaiAlias = alias !== undefined && langsung?.status !== 'cocok';
      const dicari = pakaiAlias ? alias : item.barang;
      const hasil =
         langsung?.status === 'cocok' ? langsung : cocokkanNama(dicari, kandidat);
      if (hasil.status === 'cocok') {
         barang = hasil.barang;
         if (pakaiAlias) {
            alasan.push(`dicocokkan sebagian dengan '${barang.nama}'`);
         }
      } else if (hasil.status === 'ambigu') {
         const [a, b] = hasil.barang;
         alasan.push(`nama barang ambigu: "${a.nama}" atau "${b.nama}"`);
      } else {
         const semua = cocokkanKata(
            dicari,
            kandidat.map((k) => k.barang),
         );
         if (semua.length === 1) {
            barang = semua[0];
            alasan.push(`dicocokkan sebagian dengan '${barang.nama}'`);
         } else if (semua.length > 1) {
            const nama = semua.map((b) => b.nama).join(', ');
            alasan.push(`lebih dari satu barang cocok: ${nama}`);
         } else {
            barang = cukupPanjang(item.barang)
               ? cocokkanTerdekat(dicari, kandidat)
               : null;
            alasan.push(
               barang
                  ? `perkiraan terdekat dari '${item.barang}': ${barang.nama}`
                  : 'barang tidak ditemukan di katalog',
            );
         }
      }
   } else if (item.jenis !== 'batal') {
      alasan.push('nama barang tidak disebut');
   }

   if (item.jenis === null) alasan.push('jenis transaksi tidak dikenali');

   if (perluDariEkstraktor || item.status === 'perlu_konfirmasi') {
      alasan.push(...(item.catatan || 'ekstraktor meminta konfirmasi').split('; '));
   }

   const alasanUnik = [...new Set(alasan)];
   const satuanBawaan = !item.satuan && barang !== null;

   return {
      barangId: barang?.id ?? null,
      barangNama: barang?.nama ?? null,
      barangMentah: item.barang,
      jumlah: item.jumlah,
      satuan: item.satuan || (barang?.satuanDasar ?? null),
      satuanBawaan,
      jenis: item.jenis,
      bonus: item.bonus,
      target: item.target,
      catatan: item.catatan,
      perluKonfirmasi: alasanUnik.length > 0,
      alasan: alasanUnik.length ? alasanUnik.join('; ') : null,
   };
};

export const ekstrakTransaksi = async (teks: string) => {
   const { status, transaksi } = await panggilEkstrak(normalisasiTeks(teks));
   const kandidat = transaksi.length ? await daftarKandidat() : [];

   return {
      status,
      transaksi: transaksi.map((item) =>
         lengkapi(item, kandidat, status === 'perlu_konfirmasi'),
      ),
   };
};
