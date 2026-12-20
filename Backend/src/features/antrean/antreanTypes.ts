import type { JenisTransaksi, StatusTransaksi } from '@prisma/client';

export type BarangCocok = {
   id: number;
   nama: string;
   satuanDasar: string;
   hargaJual: number;
   hargaBeli: number | null;
   konversi: { satuan: string; isi: unknown }[];
};

export type BarisTransaksi = {
   id: number;
   barangId: number | null;
   barangMentah: string | null;
   jenis: JenisTransaksi;
   merekId: string | null;
   merekNama: string | null;
   jumlah: unknown;
   satuan: string | null;
   jumlahDasar: unknown;
   hargaSatuan: number;
   bonus: unknown;
   target: string | null;
   status: StatusTransaksi;
   catatan: string;
   alasan: string | null;
   kelompokId: string | null;
   tanggal: Date;
   waktu: Date;
   barang: BarangCocok | null;
};

export type BarisBaru = {
   barangId: number | null;
   barangMentah: string | null;
   jenis: JenisTransaksi;
   merekId: string | null;
   merekNama: string | null;
   jumlah: number | null;
   satuan: string | null;
   bonus: number;
   target: string | null;
   catatan: string;
   alasan: string | null;
   kelompokId: string | null;
};

export type PerubahanBaris = {
   barangId?: number | null;
   jumlah?: number;
   satuan?: string;
   jenis?: JenisTransaksi;
   jumlahDasar?: number;
   hargaSatuan?: number;
   total?: number | null;
   status?: StatusTransaksi;
   alasan?: string | null;
};

export type CariTersimpan = {
   sebelum: { id: number; waktu: Date };
   jenis: JenisTransaksi[];
   barangId?: number;
   jumlah?: number;
   satuan?: string;
};
