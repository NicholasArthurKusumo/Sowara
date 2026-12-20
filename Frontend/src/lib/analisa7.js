import { ringkasanHari } from './apiSowara.js'
import { geser, hariIni } from './tanggal.js'
import { dariTersimpan, ringkasUang } from './transaksiAturan.js'

export async function getAnalisa7Hari({ akhir = hariIni(), ambil = ringkasanHari, sinyal } = {}) {
  const tanggal = Array.from({ length: 7 }, (_, i) => geser(akhir, i - 6))
  const jawaban = await Promise.all(tanggal.map((t) => ambil(t, sinyal)))
  return jawaban.map((r, i) => ({
    tanggal: tanggal[i],
    masuk: r.pembelian.terkonfirmasi,
    terjual: r.penjualan.terkonfirmasi,
  }))
}

export function skalaSumbu(tertinggi) {
  const kasar = Math.max(tertinggi, 4) / 4
  const pangkat = 10 ** Math.floor(Math.log10(kasar))
  const langkah = Math.max(1, [1, 2, 5, 10].map((n) => n * pangkat).find((n) => n >= kasar))
  const maks = Math.ceil(Math.max(tertinggi, 4) / langkah) * langkah
  return { maks, garis: Array.from({ length: Math.round(maks / langkah) }, (_, i) => (i + 1) * langkah) }
}

export function irisanPai(masuk, terjual) {
  const total = masuk + terjual
  if (!total) return { kosong: true }
  let penuh = null
  if (!terjual) penuh = 'masuk'
  if (!masuk) penuh = 'terjual'
  return { kosong: false, masuk: masuk / total, penuh }
}

export function jalurIrisan(bagian) {
  const sudut = bagian * 2 * Math.PI
  const bulat = (n) => Math.round(n * 1000) / 1000
  const x = bulat(100 - 100 * Math.sin(sudut))
  const y = bulat(100 - 100 * Math.cos(sudut))
  return `M 100 100 L 100 0 A 100 100 0 ${bagian > 0.5 ? 1 : 0} 0 ${x} ${y} Z`
}

export function uangHari(baris) {
  const uang = ringkasUang(baris.map(dariTersimpan), [])
  const penjualan = uang.keluar ?? 0
  const pembelian = uang.masuk ?? (uang.tanpaHargaBeli ? null : 0)
  return { penjualan, pembelian, keuntungan: penjualan - (pembelian ?? 0), tanpaHargaBeli: uang.tanpaHargaBeli }
}
