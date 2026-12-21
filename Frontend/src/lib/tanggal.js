import { tanggalWib } from './transaksiAturan.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const GESER_PANAH = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export const hariIni = (kini) => tanggalWib(kini)

const keUtc = (tanggal) => new Date(`${tanggal}T00:00:00Z`)
const keTeks = (d) => d.toISOString().slice(0, 10)

export function geser(tanggal, n) {
  const d = keUtc(tanggal)
  d.setUTCDate(d.getUTCDate() + n)
  return keTeks(d)
}

export const tanggalPendek = (tanggal) => `${Number(tanggal.slice(8))} ${BULAN_PENDEK[Number(tanggal.slice(5, 7)) - 1]}`
export const tanggalHariBulan = (tanggal) => `${Number(tanggal.slice(8))} ${BULAN[Number(tanggal.slice(5, 7)) - 1]}`
export const namaBulan = (bulan) => `${BULAN[Number(bulan.slice(5, 7)) - 1]} ${bulan.slice(0, 4)}`

export function tanggalSah(teks) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks ?? '')) return false
  const d = keUtc(teks)
  return !Number.isNaN(d.getTime()) && keTeks(d) === teks
}

function dariKueri(kueri, nama, kini, terawal) {
  const diminta = new URLSearchParams(kueri).get(nama)
  const sekarang = hariIni(kini)
  if (diminta === null) return { tanggal: sekarang, alihkan: false }
  if (!tanggalSah(diminta) || diminta > sekarang || (terawal && diminta < terawal)) return { tanggal: sekarang, alihkan: true }
  return { tanggal: diminta, alihkan: false }
}

export const tanggalHarian = (kueri, kini, terawal) => dariKueri(kueri, 'tanggal', kini, terawal)
export const akhirMinggu = (kueri, kini, terawal) => dariKueri(kueri, 'akhir', kini, terawal && geser(terawal, 6))

export const jendela7 = (akhir) => Array.from({ length: 7 }, (_, i) => geser(akhir, i - 6))
export const namaHari = (tanggal) => `${HARI[keUtc(tanggal).getUTCDay()]}, ${tanggalHariBulan(tanggal)}`

export function rentang(awal, akhir) {
  if (awal.slice(0, 7) === akhir.slice(0, 7)) return `${Number(awal.slice(8))}-${tanggalHariBulan(akhir)}`
  return `${tanggalPendek(awal)} - ${tanggalPendek(akhir)}`
}

export function geserBulan(bulan, n) {
  const d = keUtc(`${bulan}-01`)
  d.setUTCMonth(d.getUTCMonth() + n)
  return keTeks(d).slice(0, 7)
}

export function kalender(bulan, kini, terawal) {
  const sekarang = hariIni(kini)
  const awal = keUtc(`${bulan}-01`)
  const kosong = (awal.getUTCDay() + 6) % 7
  const jumlah = Number(geser(`${geserBulan(bulan, 1)}-01`, -1).slice(8))
  return [
    ...Array(kosong).fill(null),
    ...Array.from({ length: jumlah }, (_, i) => {
      const tanggal = `${bulan}-${String(i + 1).padStart(2, '0')}`
      return { tanggal, hari: i + 1, mati: tanggal > sekarang || Boolean(terawal && tanggal < terawal) }
    }),
  ]
}

export function gerakFokus(tanggal, tombol, kini, terawal) {
  const tujuan = geser(tanggal, GESER_PANAH[tombol] ?? 0)
  return tujuan > hariIni(kini) || (terawal && tujuan < terawal) ? tanggal : tujuan
}
