import { PESAN_KOSONG_DAFTAR, PESAN_OFFLINE, PESAN_TAK_DITEMUKAN, onlineSekarang } from './status.js'

export const PESAN_KATEGORI_KOSONG = 'Belum ada barang di kategori ini. Pilih kategori lain atau tambah barang.'
export const PESAN_RENTANG_KOSONG = 'Belum ada barang masuk atau terjual pada rentang ini. Catat barang masuk atau penjualan dulu, atau pilih rentang lain.'
export const PESAN_HARI_KOSONG = 'Belum ada transaksi barang ini hari ini. Catat barang masuk atau penjualan dulu, atau pilih rentang lain.'
export const PESAN_MEREK_KOSONG = 'Belum ada stok per merek. Catat barang masuk atau tambahkan merek lewat Tambah Barang.'
export const PESAN_BUTUH_JARINGAN = 'Butuh internet. Sambungkan dulu, lalu coba lagi.'

export function keadaanGrid({ siap, galat, jumlahDaftar, jumlahTampil, kueri = '', kategori = null }) {
  if (!siap) return 'muat'
  if (galat) return 'galat'
  if (jumlahDaftar === 0) return 'kosong'
  if (jumlahTampil > 0) return 'isi'
  return String(kueri).trim() !== '' ? 'tak-ditemukan' : kategori ? 'kategori-kosong' : 'tak-ditemukan'
}

export function pesanKeadaan(keadaan) {
  if (keadaan === 'kosong') return PESAN_KOSONG_DAFTAR
  if (keadaan === 'tak-ditemukan') return PESAN_TAK_DITEMUKAN
  if (keadaan === 'kategori-kosong') return PESAN_KATEGORI_KOSONG
  return null
}

export function alasanHapusBarang(jumlah) {
  return jumlah > 0 ? null : 'Pilih minimal satu barang dulu.'
}

export function alasanPilihSemua(jumlahTampil) {
  return jumlahTampil > 0 ? null : 'Belum ada barang yang bisa dipilih.'
}

export function alasanSelesaiTambah(jumlahDitambah) {
  return jumlahDitambah > 0 ? null : 'Tambahkan minimal satu barang dulu.'
}

export function alasanTambahKatalog({ siap, online }) {
  if (!online) return PESAN_OFFLINE
  return siap ? null : 'Tunggu daftar barang selesai dimuat.'
}

export function alasanSimpanMerek({ sibuk, online, berubah, galatInput }) {
  if (sibuk) return 'Sedang menyimpan.'
  if (!online) return PESAN_BUTUH_JARINGAN
  if (galatInput) return 'Perbaiki isian stok dulu.'
  return berubah ? null : 'Ubah stok atau tandai Hapus dulu.'
}

export function pesanDihapus(nama) {
  if (nama.length === 1) return `${nama[0]} dihapus dari daftar`
  return `${nama.length} barang dihapus dari daftar`
}

export function pesanStokDisimpan(nama) {
  return `Stok ${nama} disimpan`
}

export function galatTindakan(galat, tindakan, nyala = onlineSekarang()) {
  if (!nyala) return `${tindakan} gagal karena kamu sedang offline. ${PESAN_BUTUH_JARINGAN}`
  const rinci = String(galat?.message ?? '').trim()
  if (!rinci || /^(failed to fetch|networkerror|load failed)/i.test(rinci)) {
    return `${tindakan} gagal karena server tidak terjangkau. Cek koneksi, lalu coba lagi.`
  }
  return `${tindakan} gagal: ${rinci.replace(/\.$/, '')}. Periksa isian lalu coba lagi.`
}
