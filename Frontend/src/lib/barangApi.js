import { KATALOG } from '../services/katalog.js'
import { fotoBarang } from './fotoBarang.js'
import { bulat3 } from './format.js'

export const TANPA_MEREK = 'Tanpa Merek'

const kecil = (teks) => String(teks ?? '').trim().toLowerCase()

export function cariKatalogNama(nama) {
  const dicari = kecil(nama)
  if (!dicari) return null
  return KATALOG.find((k) => [k.nama, ...(k.alias ?? [])].some((n) => kecil(n) === dicari)) ?? null
}

export function namaMerek(merekId, katalog) {
  const dicari = kecil(merekId)
  const cocok = katalog?.merek.find((m) => kecil(m.nama) === dicari || kecil(m.merekId) === dicari)
  if (cocok) return cocok.nama
  return String(merekId).startsWith('M-') ? String(merekId).slice(2).replace(/-/g, ' ') : String(merekId)
}

export function petakanBarang(baris) {
  const katalog = cariKatalogNama(baris.nama)
  return {
    id: baris.id,
    produkId: katalog?.produkId ?? null,
    nama: baris.nama,
    label: baris.nama,
    satuan: baris.satuan,
    harga: baris.harga,
    hargaBeli: baris.hargaBeli ?? null,
    stok: baris.stok,
    stokMerek: (baris.stok_merek ?? []).map((r) => ({
      merekId: r.merek_id,
      nama: namaMerek(r.merek_id, katalog),
      stok: r.stok,
    })),
    foto: katalog?.foto ?? fotoBarang(baris.nama)?.thumb ?? null,
    kategori: katalog?.kategori ?? [],
    katalog,
  }
}

export const petakanDaftar = (daftar) => (daftar ?? []).map(petakanBarang)

export function stokTanpaMerek(barang) {
  const jumlah = barang.stokMerek.reduce((n, r) => n + r.stok, 0)
  return Math.max(0, bulat3(barang.stok - jumlah))
}

export function namaSudahAda(daftar, nama) {
  const dicari = kecil(nama)
  return daftar.some((b) => kecil(b.nama) === dicari)
}
