import { uraiAngka } from './format.js'

export const POLA_EMAIL = /^\S+@\S+\.\S+$/

export function gabung(bagian) {
  if (bagian.length <= 1) return bagian.join('')
  if (bagian.length === 2) return `${bagian[0]} dan ${bagian[1]}`
  return `${bagian.slice(0, -1).join(', ')}, dan ${bagian[bagian.length - 1]}`
}

function kalimat(bagian) {
  return bagian.length ? `Isi ${gabung(bagian)} dulu.` : null
}

export function alasanMasuk({ email, sandi }) {
  const bagian = []
  if (!email.trim()) bagian.push('email')
  if (!sandi) bagian.push('kata sandi')
  return kalimat(bagian)
}

export function alasanDaftar({ email, sandi }) {
  const bagian = []
  if (!email.trim()) bagian.push('email')
  else if (!POLA_EMAIL.test(email.trim())) bagian.push('email yang formatnya benar')
  if (sandi.length < 8) bagian.push('kata sandi minimal 8 karakter')
  if (bagian.length === 2 && bagian[0] === 'email') return 'Isi email dan kata sandi (min. 8 karakter).'
  return kalimat(bagian)
}

export function alasanWarung({ nama, lokasi }) {
  const bagian = []
  if (!nama.trim()) bagian.push('nama toko')
  if (!lokasi.trim()) bagian.push('alamat toko')
  return kalimat(bagian)
}

function angkaSalah(nilai) {
  return String(nilai).trim() === '' || Number.isNaN(uraiAngka(nilai))
}

export function alasanDetail({ baris, umum, lain }) {
  const kunci = Object.keys(baris)
  if (kunci.length === 0) return 'Tambahkan Tanpa Merek atau satu merek dulu.'
  const bagian = []
  if (kunci.some((k) => angkaSalah(baris[k].hargaBeli))) bagian.push('harga beli')
  if (kunci.some((k) => angkaSalah(baris[k].harga))) bagian.push('harga jual')
  if (kunci.some((k) => angkaSalah(baris[k].stok))) bagian.push('stok')
  if (!umum.satuan.trim()) bagian.push('satuan barang')
  if (lain && umum.isiPerDus.trim() !== '') {
    const angka = uraiAngka(umum.isiPerDus)
    if (Number.isNaN(angka) || angka <= 0) bagian.push('jumlah per satuan yang benar')
  }
  return kalimat(bagian)
}

export function alasanSelesai(jumlah) {
  return jumlah > 0 ? null : 'Pilih minimal satu barang dulu.'
}
