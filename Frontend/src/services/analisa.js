import { awalHari, bulat3 } from '../lib/format.js'

const HARI_MS = 24 * 60 * 60 * 1000

function tambahHari(awal, n) {
  const d = new Date(awal)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

export function labelHari(waktu) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(waktu))
}

export function barangTerlaris(penjualan, barang) {
  const hitung = new Map()
  for (const p of penjualan) hitung.set(p.barangId, (hitung.get(p.barangId) ?? 0) + p.jumlah * p.hargaSatuan)
  const ada = barang.filter((b) => hitung.has(b.id))
  ada.sort((a, b) => hitung.get(b.id) - hitung.get(a.id))
  return ada[0]?.id ?? barang[0]?.id ?? null
}

export function susunHarian({ penjualan, masuk, hari, barangId, sekarang = Date.now() }) {
  const akhir = awalHari(sekarang)
  const mulai = tambahHari(akhir, -(hari - 1))
  const semua = !barangId || barangId === 'semua'
  const cocok = (r) => semua || r.barangId === barangId
  const baris = []
  for (let i = 0; i < hari; i += 1) {
    const awal = tambahHari(mulai, i)
    const batas = tambahHari(awal, 1)
    const j = penjualan.filter((p) => cocok(p) && p.waktu >= awal && p.waktu < batas)
    const m = masuk.filter((p) => cocok(p) && p.waktu >= awal && p.waktu < batas)
    baris.push({
      mulai: awal,
      label: labelHari(awal),
      rupiah: j.reduce((n, p) => n + p.jumlah * p.hargaSatuan, 0),
      terjual: semua ? j.length : bulat3(j.reduce((n, p) => n + p.jumlah, 0)),
      masuk: semua ? m.length : bulat3(m.reduce((n, p) => n + p.jumlah, 0)),
    })
  }
  const awalRentang = mulai
  const akhirRentang = tambahHari(akhir, 1)
  const j = penjualan.filter((p) => cocok(p) && p.waktu >= awalRentang && p.waktu < akhirRentang)
  const m = masuk.filter((p) => cocok(p) && p.waktu >= awalRentang && p.waktu < akhirRentang)
  return {
    baris,
    semua,
    ringkas: {
      total: j.reduce((n, p) => n + p.jumlah * p.hargaSatuan, 0),
      catatanTerjual: j.length,
      catatanMasuk: m.length,
    },
  }
}

export function hitungPerkiraan({ penjualan, barang, sekarang = Date.now() }) {
  if (!barang) return null
  const akhir = awalHari(sekarang)
  const batas7 = tambahHari(akhir, -6)
  const batas14 = tambahHari(akhir, -13)
  const batasAkhir = tambahHari(akhir, 1)
  const milik = penjualan.filter((p) => p.barangId === barang.id)
  const hariBeda = new Set(
    milik.filter((p) => p.waktu >= batas14 && p.waktu < batasAkhir).map((p) => awalHari(p.waktu)),
  )
  const cukup = hariBeda.size >= 3
  const total7 = milik
    .filter((p) => p.waktu >= batas7 && p.waktu < batasAkhir)
    .reduce((n, p) => n + p.jumlah, 0)
  const rataHarian = bulat3(total7 / 7)
  const nilai = Array.from({ length: 7 }, () => rataHarian)
  const hariHabis = rataHarian > 0 && barang.stok > 0 ? Math.ceil(barang.stok / rataHarian) : null
  const hari = nilai.map((v, i) => {
    const awal = tambahHari(akhir, i + 1)
    return { mulai: awal, label: labelHari(awal), nilai: v }
  })
  return { cukup, rataHarian, nilai, hariHabis, hari, nama: barang.label, barangId: barang.id, satuan: barang.satuan }
}

export { HARI_MS }
