import { KATALOG, KATEGORI } from '../services/katalog.js'

export function infoKatalog(nama) {
  const dicari = nama?.trim().toLowerCase()
  const produk = dicari
    ? KATALOG.find((p) => [p.nama, ...(p.alias ?? [])].some((n) => n.toLowerCase() === dicari))
    : null
  return {
    foto: produk?.foto ?? null,
    kategori: (produk?.kategori ?? []).slice(0, 2).map((slug) => KATEGORI[slug] ?? slug),
  }
}
