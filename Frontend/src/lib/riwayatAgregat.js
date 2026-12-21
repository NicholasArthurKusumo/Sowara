import { skalaSumbu } from './analisa7.js'
import { tanggalPendek } from './tanggal.js'

export const JENIS_HARI = [
  { kunci: 'terjual', label: 'Terjual' },
  { kunci: 'masuk', label: 'Masuk' },
  { kunci: 'habis', label: 'Habis' },
  { kunci: 'penyesuaian', label: 'Penyesuaian' },
]

export const RENTANG = [
  { kunci: 'hari', label: '1 hari' },
  { kunci: 'minggu', label: '1 minggu' },
  { kunci: 'bulan', label: '1 bulan' },
]

const putar = (bagian) => {
  const sudut = bagian * 2 * Math.PI
  const bulat = (n) => Math.round(n * 1000) / 1000
  return { x: bulat(100 + 100 * Math.sin(sudut)), y: bulat(100 - 100 * Math.cos(sudut)) }
}

export function jalurBusur(mulai, akhir) {
  const a = putar(mulai)
  const b = putar(akhir)
  return `M 100 100 L ${a.x} ${a.y} A 100 100 0 ${akhir - mulai > 0.5 ? 1 : 0} 1 ${b.x} ${b.y} Z`
}

export function irisanHari(kejadian = {}) {
  const jumlah = JENIS_HARI.map((j) => ({ ...j, nilai: Number(kejadian[j.kunci] ?? 0) }))
  const total = jumlah.reduce((n, j) => n + j.nilai, 0)
  if (!total) return { kosong: true, irisan: [], total: 0 }
  let jalan = 0
  const irisan = jumlah
    .filter((j) => j.nilai > 0)
    .map((j) => {
      const mulai = jalan
      jalan += j.nilai / total
      return { ...j, mulai, akhir: jalan, penuh: j.nilai === total }
    })
  return { kosong: false, irisan, total }
}

export function batangRentang(rentang, titik = []) {
  const batang = titik.map((t) => ({
    label: rentang === 'minggu' ? tanggalPendek(t.mulai) : `${tanggalPendek(t.mulai)} - ${tanggalPendek(t.akhir)}`,
    masuk: t.masuk,
    terjual: t.terjual,
  }))
  const tertinggi = batang.reduce((n, b) => Math.max(n, b.masuk, b.terjual), 0)
  return { batang, tertinggi, ...skalaSumbu(tertinggi), kosong: tertinggi === 0 }
}

export function modelGrafik(data) {
  if (!data) return null
  if (data.rentang === 'hari') return { rentang: 'hari', ...irisanHari(data.kejadian) }
  return { rentang: data.rentang, ...batangRentang(data.rentang, data.titik) }
}
