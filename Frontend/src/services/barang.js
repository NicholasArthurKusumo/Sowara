import { barangStore } from '../store/index.js'
import { KATALOG, cariKatalog } from './katalog.js'

export function daftarBarang() {
  return barangStore.ambil()
}

export function tambahDariKatalog(ids) {
  barangStore.ubah((daftar) => {
    const ada = new Set(daftar.map((b) => b.id))
    const baru = ids
      .filter((id) => !ada.has(id))
      .map((id) => cariKatalog(id))
      .filter(Boolean)
      .map((k) => ({
        id: k.produkId,
        nama: k.nama,
        foto: k.foto,
        satuan: k.satuan,
        isiPerDus: 1,
        harga: 0,
        stok: 0,
      }))
    return [...daftar, ...baru]
  })
}

export function hapusDariDaftar(ids) {
  const buang = new Set(ids)
  barangStore.ubah((daftar) => daftar.filter((b) => !buang.has(b.id)))
}

export function ubahBarang(id, perubahan) {
  barangStore.ubah((daftar) =>
    daftar.map((b) => (b.id === id ? { ...b, ...perubahan } : b)),
  )
}

export function terapkanKelola(idsDicentang) {
  const dipilih = new Set(idsDicentang)
  const ada = new Set(barangStore.ambil().map((b) => b.id))
  const idKatalog = KATALOG.map((k) => k.produkId)
  const tambah = idKatalog.filter((id) => dipilih.has(id) && !ada.has(id))
  const kurang = idKatalog.filter((id) => !dipilih.has(id) && ada.has(id))
  tambahDariKatalog(tambah)
  hapusDariDaftar(kurang)
  return { ditambah: tambah.length, dikurangi: kurang.length }
}
