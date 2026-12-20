import { Prisma, type JenisTransaksi } from '@prisma/client';

import {
   antreanRepository,
   type AntreanStore,
} from '@/features/antrean/antreanRepository.js';
import type {
   KonfirmasiInput,
   TambahInput,
   UbahInput,
} from '@/features/antrean/antreanSchema.js';
import type {
   BarangCocok,
   BarisTransaksi,
} from '@/features/antrean/antreanTypes.js';
import { AppError } from '@/utils/appError.js';
import { formatWaktu, keTanggal, tanggalWib } from '@/utils/waktu.js';

export const ALASAN = {
   ambigu: 'merek ambigu',
   barang: 'barang tidak ditemukan',
   jumlah: 'jumlah tidak disebut',
   nol: 'jumlah harus lebih dari nol',
   satuan: 'satuan tidak dikenal',
   transaksi: 'transaksi yang dimaksud tidak ditemukan',
   antrean: 'baris antrean tidak ditemukan',
};

type Penilaian = Pick<TambahInput, 'barang' | 'jumlah' | 'satuan' | 'target'> & {
   jenis: JenisTransaksi;
   barangId: number | null;
};

const kecil = (teks: string) => teks.trim().toLowerCase();

export const cocokkanBarang = <T extends { nama: string }>(
   nama: string,
   daftar: T[],
): T[] => {
   const dicari = kecil(nama);
   const persis = daftar.filter((b) => kecil(b.nama) === dicari);
   if (persis.length) return persis;
   return daftar.filter((b) => kecil(b.nama).includes(dicari));
};

const namaDicari = ({ barang, target }: Penilaian) => {
   if (barang) return barang;
   return target && kecil(target) !== 'terakhir' ? target : null;
};

const isiSatuan = (barang: BarangCocok, satuan: string | null) => {
   if (!satuan || kecil(satuan) === kecil(barang.satuanDasar)) return 1;
   const konversi = barang.konversi.find(
      (k) => kecil(k.satuan) === kecil(satuan),
   );
   return konversi ? Number(konversi.isi) : null;
};

export const nilai = (baris: Penilaian, daftar: BarangCocok[]) => {
   const nama = namaDicari(baris);
   let barang = daftar.find((b) => b.id === baris.barangId) ?? null;
   let alasan: string | null = null;

   if (!barang && nama) {
      const kandidat = cocokkanBarang(nama, daftar);
      if (kandidat.length === 1) barang = kandidat[0];
      else alasan = kandidat.length ? ALASAN.ambigu : ALASAN.barang;
   } else if (!barang && baris.jenis !== 'batal') {
      alasan = ALASAN.barang;
   }

   if (!alasan && baris.jenis !== 'batal') {
      if (baris.jumlah === null) alasan = ALASAN.jumlah;
      else if (baris.jumlah === 0 && baris.jenis !== 'ubah_jumlah') {
         alasan = ALASAN.nol;
      }
   }

   if (!alasan && barang && isiSatuan(barang, baris.satuan) === null) {
      alasan = ALASAN.satuan;
   }

   return { barangId: barang?.id ?? null, alasan };
};

type BarisTampil = Omit<BarisTransaksi, 'barang'> & {
   barang: { nama: string } | null;
};

const tampilkan = (baris: BarisTampil, hariIni: string) => ({
   id: baris.id,
   barang: baris.barangMentah,
   barang_id: baris.barangId,
   barang_nama: baris.barang?.nama ?? null,
   jumlah: baris.jumlah === null ? null : Number(baris.jumlah),
   satuan: baris.satuan,
   jenis: baris.jenis,
   bonus: Number(baris.bonus),
   target: baris.target,
   catatan: baris.catatan,
   perlu_perhatian: baris.alasan !== null,
   alasan: baris.alasan,
   dari_kemarin: baris.tanggal.toISOString().slice(0, 10) < hariIni,
   waktu: formatWaktu(baris.waktu),
   kelompokId: baris.kelompokId,
});

export const tambahAntrean = async (
   input: TambahInput[],
   kelompokId: string | null = null,
) => {
   const daftar = await antreanRepository.daftarBarang();
   const data = input.map((item) => ({
      ...nilai({ ...item, barangId: null }, daftar),
      barangMentah: item.barang,
      jenis: item.jenis,
      merekId: item.merek_id,
      merekNama: item.merek_nama,
      jumlah: item.jumlah,
      satuan: item.satuan,
      bonus: item.bonus,
      target: item.target,
      catatan: item.catatan,
      kelompokId,
   }));
   const hasil = await antreanRepository.tambah(data);
   const hariIni = tanggalWib();
   return hasil.map((baris) => tampilkan(baris as BarisTampil, hariIni));
};

export const daftarAntrean = async () => {
   const baris = await antreanRepository.semua();
   const hariIni = tanggalWib();
   return baris
      .sort(
         (a, b) =>
            Number(b.alasan !== null) - Number(a.alasan !== null) ||
            b.waktu.getTime() - a.waktu.getTime() ||
            b.id - a.id,
      )
      .map((b) => tampilkan(b, hariIni));
};

const tidakAda = () => new AppError('Baris antrean tidak ditemukan', 404);

export const ubahAntrean = async (id: number, input: UbahInput) => {
   const lama = await antreanRepository.cari(id);
   if (!lama) throw tidakAda();

   const daftar = await antreanRepository.daftarBarang();
   if (input.barang_id && !daftar.some((b) => b.id === input.barang_id)) {
      throw new AppError('Barang tidak ditemukan', 404);
   }

   const jumlah =
      input.jumlah ?? (lama.jumlah === null ? null : Number(lama.jumlah));
   const satuan = input.satuan ?? lama.satuan;
   const hasil = nilai(
      {
         barang: lama.barangMentah,
         barangId: input.barang_id ?? lama.barangId,
         jumlah,
         satuan,
         jenis: input.jenis ?? lama.jenis,
         target: lama.target,
      },
      daftar,
   );
   const baru = await antreanRepository.ubah(id, {
      ...hasil,
      jumlah: input.jumlah,
      satuan: input.satuan,
      jenis: input.jenis,
   });
   return tampilkan(baru, tanggalWib());
};

export const hapusAntrean = async (id: number) => {
   if (!(await antreanRepository.hapus(id))) throw tidakAda();
};

export const hapusKelompokAntrean = async (kelompokId: string) => {
   if (!(await antreanRepository.hapusKelompok(kelompokId))) {
      throw tidakAda();
   }
};

const deltaStok = (baris: BarisTransaksi, jumlahDasar: number) => {
   switch (baris.jenis) {
      case 'masuk':
      case 'ubah_jumlah':
         return jumlahDasar;
      case 'terjual':
         return -(jumlahDasar + Number(baris.bonus));
      case 'habis':
         return -jumlahDasar;
      default:
         return 0;
   }
};

const totalBaris = (
   jenis: JenisTransaksi,
   jumlahDasar: number,
   harga: number | null,
) => {
   if (jenis === 'masuk' && harga === null) return null;
   if (jenis !== 'masuk' && jenis !== 'terjual') return 0;
   return Math.round(jumlahDasar * (harga ?? 0));
};

const ubahStokMerek = async (
   store: AntreanStore,
   baris: BarisTransaksi,
   barangId: number,
   jumlahDasar: number,
   tambah: boolean,
) => {
   const delta = deltaStok(baris, jumlahDasar);
   if (!baris.merekId || delta === 0) return;
   let row = await store.merek(barangId, baris.merekId);
   if (!row && tambah) row = await store.buatMerek(barangId, baris.merekId);
   if (row) await store.ubahMerek(row.id, new Prisma.Decimal(delta));
};

const simpanBaris = async (
   store: AntreanStore,
   baris: BarisTransaksi,
   tambahMerek: boolean,
): Promise<string | null> => {
   const { barang, jenis } = baris;
   const jumlah = baris.jumlah === null ? null : Number(baris.jumlah);

   if (jenis === 'batal') {
      const sasaran = await store.cariTersimpan({
         sebelum: baris,
         jenis: ['terjual', 'masuk', 'habis', 'ubah_jumlah'],
         barangId: baris.barangId ?? undefined,
         jumlah: jumlah ?? undefined,
         satuan: baris.satuan ?? undefined,
      });
      if (!sasaran) return ALASAN.transaksi;
      await store.ubah(sasaran.id, { status: 'dibatalkan' });
      await store.ubah(baris.id, { status: 'dibatalkan' });
      return null;
   }

   if (!barang) return ALASAN.barang;
   if (jumlah === null) return ALASAN.jumlah;

   if (jenis === 'ubah_jumlah' && baris.target !== null) {
      const sasaran = await store.cariTersimpan({
         sebelum: baris,
         jenis: ['terjual', 'masuk', 'habis'],
         barangId: barang.id,
      });
      if (!sasaran) return ALASAN.transaksi;
      const satuan = baris.satuan ?? sasaran.satuan ?? barang.satuanDasar;
      const isi = isiSatuan(barang, satuan);
      if (isi === null) return ALASAN.satuan;
      const jumlahDasar = jumlah * isi;
      const dibeli = sasaran.jenis === 'masuk';
      const harga = dibeli ? barang.hargaBeli : sasaran.hargaSatuan;
      await store.ubah(sasaran.id, {
         jumlah,
         satuan,
         jumlahDasar,
         ...(dibeli ? { hargaSatuan: harga ?? 0 } : {}),
         total: totalBaris(sasaran.jenis, jumlahDasar, harga),
      });
      await store.ubah(baris.id, { status: 'dibatalkan' });
      return null;
   }

   const satuan = baris.satuan ?? barang.satuanDasar;
   const isi = isiSatuan(barang, satuan);
   if (isi === null) return ALASAN.satuan;
   let jumlahDasar = jumlah * isi;
   if (jenis === 'ubah_jumlah') jumlahDasar -= await store.stok(barang.id);

   const harga = jenis === 'masuk' ? barang.hargaBeli : barang.hargaJual;
   await store.ubah(baris.id, {
      status: 'tersimpan',
      satuan,
      jumlahDasar,
      hargaSatuan: harga ?? 0,
      total: totalBaris(jenis, jumlahDasar, harga),
   });
   await ubahStokMerek(store, baris, barang.id, jumlahDasar, tambahMerek);
   return null;
};

export const konfirmasiAntrean = (input: KonfirmasiInput) =>
   antreanRepository.transaksi(async (store) => {
      const tambahMerek = input.tambah_stok_merek ?? false;
      const ids = 'ids' in input ? [...new Set(input.ids)] : undefined;
      const kelompokId = 'kelompokId' in input ? input.kelompokId : undefined;
      const baris = await store.antrean(
         ids
            ? { ids }
            : kelompokId
              ? { kelompokId }
              : { tanggal: keTanggal(tanggalWib()) },
      );
      if (kelompokId && !baris.length) throw tidakAda();
      const dilewati: { id: number; alasan: string }[] = (ids ?? [])
         .filter((id) => !baris.some((b) => b.id === id))
         .map((id) => ({ id, alasan: ALASAN.antrean }));
      let tersimpan = 0;

      for (const item of baris) {
         const alasan =
            item.alasan ?? (await simpanBaris(store, item, tambahMerek));
         if (alasan) dilewati.push({ id: item.id, alasan });
         else tersimpan += 1;
      }

      return { tersimpan, dilewati };
   });