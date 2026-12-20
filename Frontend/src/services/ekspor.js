import { formatJam, kunciTanggal } from '../lib/format.js'

export const KOLOM = [
  'Tanggal',
  'Jam',
  'Barang',
  'Jumlah',
  'Satuan',
  'Harga satuan (Rp)',
  'Total (Rp)',
]

export function urutkanPenjualan(penjualan) {
  return [...penjualan].sort((a, b) => a.waktu - b.waktu)
}

export function susunBaris(penjualan) {
  return urutkanPenjualan(penjualan).map((p) => [
    kunciTanggal(p.waktu),
    formatJam(p.waktu),
    p.nama,
    p.jumlah,
    p.satuan,
    p.hargaSatuan,
    p.jumlah * p.hargaSatuan,
  ])
}

export function namaBerkas(sekarang = Date.now()) {
  return `penjualan-sowara-${kunciTanggal(sekarang)}.xlsx`
}

export function susunSel(penjualan) {
  const kepala = KOLOM.map((value) => ({
    value,
    type: String,
    fontWeight: 'bold',
  }))
  const isi = susunBaris(penjualan).map((baris) =>
    baris.map((value) =>
      typeof value === 'number'
        ? { value, type: Number }
        : { value, type: String },
    ),
  )
  return [kepala, ...isi]
}

export async function eksporPenjualan(penjualan, sekarang = Date.now()) {
  if (penjualan.length === 0) return { kosong: true }
  const { default: tulis } = await import('write-excel-file/browser')
  const blob = await tulis(susunSel(penjualan), {
    columns: [
      { width: 12 },
      { width: 8 },
      { width: 32 },
      { width: 10 },
      { width: 10 },
      { width: 18 },
      { width: 14 },
    ],
  }).toBlob()
  const nama = namaBerkas(sekarang)
  unduhBlob(blob, nama)
  return { nama, jumlah: penjualan.length }
}

export function unduhBlob(blob, nama) {
  const url = URL.createObjectURL(blob)
  const tautan = document.createElement('a')
  tautan.href = url
  tautan.download = nama
  document.body.appendChild(tautan)
  tautan.click()
  tautan.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
