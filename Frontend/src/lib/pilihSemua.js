import { saringBarang } from './saringBarang.js'

export function pilihSemua(daftar, { kueri = '', kategori = null } = {}) {
  return saringBarang(daftar, { kueri, kategori }).map((b) => b.id)
}

export function alihPilihan(terpilih, id) {
  return terpilih.includes(id) ? terpilih.filter((x) => x !== id) : [...terpilih, id]
}

export function semuaTerpilih(daftar, terpilih, saringan) {
  const sasaran = pilihSemua(daftar, saringan)
  return sasaran.length > 0 && sasaran.every((id) => terpilih.includes(id))
}
