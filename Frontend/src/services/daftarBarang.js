import { barangStore, stokMerekStore } from '../store/index.js'
import { bulat3 } from '../lib/format.js'
import { KATALOG, KATEGORI, cariKatalog } from './katalog.js'
import { normalisasi } from './pencocokan.js'

function bersihkan(baris) {
  const angka = (nilai) => {
    const hasil = Number(nilai)
    return Number.isFinite(hasil) && hasil >= 0 ? hasil : 0
  }
  return {
    merekId: baris.merekId ?? null,
    hargaBeli: angka(baris.hargaBeli),
    satuan: String(baris.satuan ?? '').trim(),
    satuanLain: String(baris.satuanLain ?? '').trim(),
    isiPerDus: baris.isiPerDus == null || baris.isiPerDus === '' ? null : angka(baris.isiPerDus),
    harga: angka(baris.harga),
    stok: bulat3(angka(baris.stok)),
  }
}

export function simpanIsianBarang(produkId, baris) {
  const katalog = cariKatalog(produkId)
  const isian = (baris ?? []).map(bersihkan)
  if (!katalog || isian.length === 0) return null
  const utama = isian.find((r) => r.merekId === null) ?? isian[0]
  const merek = isian.filter((r) => r.merekId !== null)
  const item = {
    id: produkId,
    produkId,
    satuan: utama.satuan || katalog.satuan,
    harga: utama.harga,
    hargaBeli: utama.hargaBeli,
    satuanLain: utama.satuanLain,
    isiPerDus: utama.isiPerDus,
    tanpaMerek: isian.some((r) => r.merekId === null),
    stok: bulat3(isian.reduce((jumlah, r) => jumlah + r.stok, 0)),
  }
  barangStore.ubah((daftar) =>
    daftar.some((b) => b.id === produkId)
      ? daftar.map((b) => (b.id === produkId ? { ...b, ...item } : b))
      : [...daftar, item],
  )
  stokMerekStore.ubah((daftar) => [
    ...daftar.filter((r) => r.barangId !== produkId),
    ...merek.map((r) => ({
      barangId: produkId,
      merekId: r.merekId,
      stok: r.stok,
      harga: r.harga,
      hargaBeli: r.hargaBeli,
    })),
  ])
  return item
}

export function bacaIsianBarang(produkId) {
  const barang = barangStore.ambil().find((b) => b.id === produkId)
  if (!barang) return []
  const merek = stokMerekStore.ambil().filter((r) => r.barangId === produkId)
  const sisa = bulat3(Math.max(0, barang.stok - merek.reduce((jumlah, r) => jumlah + r.stok, 0)))
  const umum = {
    satuan: barang.satuan,
    satuanLain: barang.satuanLain ?? '',
    isiPerDus: barang.isiPerDus ?? null,
  }
  const baris = []
  if (barang.tanpaMerek ?? (merek.length === 0 || sisa > 0)) {
    baris.push({ merekId: null, hargaBeli: barang.hargaBeli ?? 0, harga: barang.harga, stok: sisa, ...umum })
  }
  for (const r of merek) {
    baris.push({
      merekId: r.merekId,
      hargaBeli: r.hargaBeli ?? 0,
      harga: r.harga > 0 ? r.harga : barang.harga,
      stok: r.stok,
      ...umum,
    })
  }
  return baris
}

export function hargaUntuk(barang, merekId) {
  if (merekId) {
    const baris = stokMerekStore.ambil().find((r) => r.barangId === barang.id && r.merekId === merekId)
    if (baris && baris.harga > 0) return baris.harga
  }
  return barang.harga
}

export function labelKategori(slug) {
  return KATEGORI[slug] ?? slug
}

export function saringKatalog(cari = '', kategori = null) {
  const kata = normalisasi(cari)
  return KATALOG.filter((k) => {
    if (kategori && !k.kategori.includes(kategori)) return false
    if (kata.length === 0) return true
    const jerami = normalisasi([k.nama, ...k.alias, ...k.kategori.map(labelKategori)].join(' ')).join(' ')
    return kata.every((x) => jerami.includes(x))
  })
}
