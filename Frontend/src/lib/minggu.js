import { getAnalisa7Hari } from './analisa7.js'
import { daftarBarang, ringkasanHari, transaksiHarian } from './apiSowara.js'
import { hariIni, jendela7 } from './tanggal.js'

export const terkonfirmasi = (baris) => baris.filter((b) => !b.status || b.status === 'tersimpan')

export async function getMinggu({ akhir = hariIni(), ambil = transaksiHarian, ambilRingkasan = ringkasanHari, ambilBarang = daftarBarang, sinyal } = {}) {
  const tanggal = jendela7(akhir)
  const [jawaban, deret, barang] = await Promise.all([
    Promise.all(tanggal.map((t) => ambil(t, sinyal))),
    getAnalisa7Hari({ akhir, ambil: ambilRingkasan, sinyal }),
    ambilBarang(),
  ])
  const hari = jawaban.map((j, i) => ({ tanggal: tanggal[i], baris: terkonfirmasi(j.data) }))
  const jumlah = (kunci) => deret.reduce((n, h) => n + h[kunci], 0)
  return { hari, deret, barang, masuk: jumlah('masuk'), terjual: jumlah('terjual'), jumlahBaris: hari.reduce((n, h) => n + h.baris.length, 0) }
}
