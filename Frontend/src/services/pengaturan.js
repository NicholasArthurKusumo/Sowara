import {
  masukStore,
  penjualanStore,
  penyesuaianStore,
  pengaturanStore,
} from '../store/index.js'
import { ringanUntuk } from '../lib/ringan.js'

export const HARI_MS = 24 * 60 * 60 * 1000
export const BATAS_HARI = 30

export function aturPengaturan(bagian) {
  pengaturanStore.ubah((p) => ({ ...p, ...bagian }))
}

export function batasLama(sekarang = Date.now()) {
  return sekarang - BATAS_HARI * HARI_MS
}

export function hitungCatatanLama(sekarang = Date.now()) {
  const batas = batasLama(sekarang)
  return [penjualanStore, masukStore, penyesuaianStore].reduce(
    (jumlah, store) => jumlah + store.ambil().filter((c) => c.waktu < batas).length,
    0,
  )
}

export function bersihkanCatatanLama(sekarang = Date.now()) {
  const batas = batasLama(sekarang)
  for (const store of [penjualanStore, masukStore, penyesuaianStore]) {
    if (store.ambil().some((c) => c.waktu < batas)) {
      store.ubah((daftar) => daftar.filter((c) => c.waktu >= batas))
    }
  }
}

export function bersihkanBilaAktif(sekarang = Date.now()) {
  if (pengaturanStore.ambil().simpanSebulan) bersihkanCatatanLama(sekarang)
}

export function nyalakanSimpanSebulan(sekarang = Date.now()) {
  aturPengaturan({ simpanSebulan: true })
  bersihkanCatatanLama(sekarang)
}

export function matikanSimpanSebulan() {
  aturPengaturan({ simpanSebulan: false })
}

export function efekMenyala(efek) {
  return !ringanUntuk(efek)
}

export function gantiEfek() {
  aturPengaturan({ efek: efekMenyala(pengaturanStore.ambil().efek) ? 'ringan' : 'penuh' })
}
