import { useStore } from '../store/buatStore.js'
import {
  barangStore,
  penyesuaianStore,
  stokMerekStore,
} from '../store/index.js'
import { bulat3, buatId } from '../lib/format.js'
import { KATALOG, cariKatalog } from './katalog.js'

export function infoBarang(barang) {
  const katalog = cariKatalog(barang.produkId)
  const nama = katalog?.nama ?? barang.produkId
  return {
    ...barang,
    nama,
    foto: katalog?.foto ?? null,
    kategori: katalog?.kategori ?? [],
    label: nama,
  }
}

export function useDaftarBarang() {
  return useStore(barangStore).map(infoBarang)
}

export function daftarBarang() {
  return barangStore.ambil().map(infoBarang)
}

export function tambahBarang(produkIds) {
  barangStore.ubah((daftar) => {
    const ada = new Set(daftar.map((b) => b.produkId))
    const baru = produkIds
      .filter((id) => !ada.has(id))
      .map((id) => cariKatalog(id))
      .filter(Boolean)
      .map((k) => ({
        id: k.produkId,
        produkId: k.produkId,
        satuan: k.satuan,
        harga: 0,
        stok: 0,
      }))
    return [...daftar, ...baru]
  })
}

export function hapusDariDaftar(ids) {
  const buang = new Set(ids)
  barangStore.ubah((daftar) => daftar.filter((b) => !buang.has(b.id)))
  stokMerekStore.ubah((daftar) => daftar.filter((r) => !buang.has(r.barangId)))
}

export function ubahBarang(id, perubahan) {
  barangStore.ubah((daftar) =>
    daftar.map((b) => (b.id === id ? { ...b, ...perubahan } : b)),
  )
}

export function terapkanKelola(idsDicentang) {
  const dipilih = new Set(idsDicentang)
  const ada = new Set(barangStore.ambil().map((b) => b.id))
  const semua = KATALOG.map((k) => k.produkId)
  const tambah = semua.filter((id) => dipilih.has(id) && !ada.has(id))
  const kurang = semua.filter((id) => !dipilih.has(id) && ada.has(id))
  tambahBarang(tambah)
  hapusDariDaftar(kurang)
  return { ditambah: tambah.length, dikurangi: kurang.length }
}

export function aturMerekDijual(barangId, merekIds) {
  const dipilih = new Set(merekIds)
  stokMerekStore.ubah((daftar) => {
    const sisa = daftar.filter(
      (r) => r.barangId !== barangId || dipilih.has(r.merekId),
    )
    const ada = new Set(sisa.filter((r) => r.barangId === barangId).map((r) => r.merekId))
    const baru = merekIds
      .filter((id) => !ada.has(id))
      .map((merekId) => ({ barangId, merekId, stok: 0 }))
    return [...sisa, ...baru]
  })
}

export function jumlahStokMerek(barangId) {
  return bulat3(
    stokMerekStore
      .ambil()
      .filter((r) => r.barangId === barangId)
      .reduce((n, r) => n + r.stok, 0),
  )
}

export function selisihMerek(barangId, stokPerMerek) {
  const barang = barangStore.ambil().find((b) => b.id === barangId)
  if (!barang) return 0
  const jumlah = bulat3(stokPerMerek.reduce((n, r) => n + r.stok, 0))
  return bulat3(jumlah - barang.stok)
}

export function selaraskanTotal(barangId, waktu = Date.now()) {
  const barang = barangStore.ambil().find((b) => b.id === barangId)
  if (!barang) return 0
  const selisih = bulat3(jumlahStokMerek(barangId) - barang.stok)
  if (selisih <= 0) return 0
  ubahBarang(barangId, { stok: bulat3(barang.stok + selisih) })
  penyesuaianStore.ubah((daftar) => [
    ...daftar,
    {
      id: buatId('sesuai'),
      jenis: 'penyesuaian',
      waktu,
      barangId,
      nama: infoBarang(barang).nama,
      selisih,
      satuan: barang.satuan,
    },
  ])
  return selisih
}

export function simpanStokMerek(barangId, stokPerMerek, waktu = Date.now()) {
  const barang = barangStore.ambil().find((b) => b.id === barangId)
  if (!barang) return null
  stokMerekStore.ubah((daftar) => {
    const lama = new Map(daftar.filter((r) => r.barangId === barangId).map((r) => [r.merekId, r]))
    return [
      ...daftar.filter((r) => r.barangId !== barangId),
      ...stokPerMerek.map((r) => ({ ...lama.get(r.merekId), barangId, merekId: r.merekId, stok: bulat3(r.stok) })),
    ]
  })
  return selaraskanTotal(barangId, waktu)
}
