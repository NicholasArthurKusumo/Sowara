import { KATEGORI } from '../services/katalog.js'
import { normalisasi } from '../services/pencocokan.js'

export function lipat(teks) {
  return normalisasi(String(teks ?? '').normalize('NFD').replace(/\p{M}/gu, '')).join(' ')
}

export function cocokKueri(barang, kueri) {
  const kata = lipat(kueri).split(' ').filter(Boolean)
  if (kata.length === 0) return true
  const jerami = lipat([barang.nama, ...(barang.kategori ?? []).map((slug) => KATEGORI[slug] ?? slug)].join(' '))
  return kata.every((k) => jerami.includes(k))
}

export function saringBarang(daftar, { kueri = '', kategori = null } = {}) {
  return daftar.filter((b) => (!kategori || (b.kategori ?? []).includes(kategori)) && cocokKueri(b, kueri))
}
