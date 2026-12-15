import { awalHari } from '../lib/format.js'

export function penjualanHariIni(semua, sekarang = Date.now()) {
  const mulai = awalHari(sekarang)
  const akhir = mulai + 24 * 60 * 60 * 1000
  return semua
    .filter((p) => p.waktu >= mulai && p.waktu < akhir)
    .sort((a, b) => a.waktu - b.waktu)
}

export function totalPenjualan(baris) {
  return baris.reduce((jumlah, p) => jumlah + p.jumlah * p.hargaSatuan, 0)
}
