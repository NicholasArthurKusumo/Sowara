import { adaGagalTulis, setelGagalTulis } from '../store/buatStore.js'

export const PESAN_GALAT = 'Terjadi masalah. Coba lagi.'
export const PESAN_OFFLINE = 'Kamu sedang offline. Data yang sudah kamu isi tetap tersimpan.'
export const PESAN_KOSONG_DAFTAR = 'Belum ada barang terdaftar. Pilih barang dari daftar.'
export const PESAN_TAK_DITEMUKAN = 'Barang tidak ditemukan. Coba kata lain.'
export const PESAN_SUKSES_BARANG = 'Barang berhasil didaftarkan.'
export const PESAN_SUKSES_DAFTAR = 'Akun berhasil dibuat.'
export const PESAN_SUKSES_SELESAI = 'Pendaftaran selesai. Selamat mencatat.'
export const DURASI_KONFIRMASI = 3000

export function onlineSekarang(nav = globalThis.navigator) {
  return nav?.onLine !== false
}

export function keadaanDaftar({ jumlah, kueri = '', kategori = null }) {
  if (jumlah > 0) return 'isi'
  return String(kueri).trim() !== '' || kategori ? 'tak-ditemukan' : 'kosong'
}

export function bisaBersihkan({ kueri = '', kategori = null }) {
  return String(kueri).trim() !== '' || Boolean(kategori)
}

export function jalankanAman(fn) {
  setelGagalTulis(false)
  try {
    const nilai = fn()
    return adaGagalTulis() ? { galat: PESAN_GALAT } : { nilai }
  } catch {
    return { galat: PESAN_GALAT }
  }
}

export async function jalankanAmanAsync(fn) {
  setelGagalTulis(false)
  try {
    const nilai = await fn()
    return adaGagalTulis() ? { galat: PESAN_GALAT, nilai } : { nilai }
  } catch (sebab) {
    return { galat: PESAN_GALAT, sebab }
  }
}
