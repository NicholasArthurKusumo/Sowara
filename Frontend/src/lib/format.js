const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const BULAN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const angka = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 })

export function bulat3(nilai) {
  return Math.round((Number(nilai) + Number.EPSILON) * 1000) / 1000
}

export function formatAngka(nilai) {
  return angka.format(bulat3(nilai))
}

export function uraiAngka(teks) {
  const bersih = String(teks ?? '').trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(bersih)) return NaN
  return bulat3(Number(bersih))
}

export function formatRupiah(nilai) {
  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(nilai))}`
}

function dua(n) {
  return String(n).padStart(2, '0')
}

export function formatJam(waktu) {
  const d = new Date(waktu)
  return `${dua(d.getHours())}.${dua(d.getMinutes())}`
}

export function formatTanggal(waktu, denganTahun = true) {
  const d = new Date(waktu)
  const dasar = `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`
  return denganTahun ? `${dasar} ${d.getFullYear()}` : dasar
}

export function kunciTanggal(waktu) {
  const d = new Date(waktu)
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`
}

export function awalHari(waktu = Date.now()) {
  const d = new Date(waktu)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function buatId(awalan) {
  const acak =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  return `${awalan}-${acak}`
}

export function namaKategori(kategori) {
  const teks = String(kategori ?? '').replace(/_/g, ' ')
  return teks.charAt(0).toUpperCase() + teks.slice(1)
}
