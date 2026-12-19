import {
  akunStore,
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
  penyesuaianStore,
  prediksiStore,
  sesiStore,
  stokMerekStore,
  warungStore,
} from '../store/index.js'
import { buatId } from '../lib/format.js'

const ITERASI = 150000

function ke64(bytes) {
  let teks = ''
  bytes.forEach((b) => {
    teks += String.fromCharCode(b)
  })
  return btoa(teks)
}

function dariBase64(teks) {
  return Uint8Array.from(atob(teks), (c) => c.charCodeAt(0))
}

async function hash(sandi, garam) {
  const kunci = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(sandi),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bit = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: garam, iterations: ITERASI, hash: 'SHA-256' },
    kunci,
    256,
  )
  return ke64(new Uint8Array(bit))
}

export async function daftar({ nama, email, sandi }) {
  const surel = email.trim().toLowerCase()
  const ada = akunStore.ambil().find((a) => a.email === surel)
  if (ada) {
    const warung = warungStore.ambil()
    const cocok = !warung.onboardingSelesai && (await hash(sandi, dariBase64(ada.garam))) === ada.sandiHash
    if (!cocok) return { galat: { kolom: 'email', pesan: 'Email ini sudah terdaftar. Coba masuk saja.' } }
    sesiStore.atur({ akunId: ada.id })
    return { akun: ada, lanjut: true, tujuan: langkahOnboarding(warung) }
  }
  const garam = crypto.getRandomValues(new Uint8Array(16))
  const akun = {
    id: buatId('akun'),
    nama: nama.trim(),
    email: surel,
    sandiHash: await hash(sandi, garam),
    garam: ke64(garam),
  }
  akunStore.ubah((daftarAkun) => [...daftarAkun, akun])
  hapusDataWarung()
  warungStore.atur({ nama: '', lokasi: '', onboardingSelesai: false })
  sesiStore.atur({ akunId: akun.id })
  return { akun }
}

const AKUN_GOOGLE = { nama: 'Akun Google', email: 'google@sowara.id', sandi: 'google-simulasi-sowara' }

export function daftarGoogle() {
  return daftar(AKUN_GOOGLE)
}

export async function masuk({ email, sandi }) {
  const surel = email.trim().toLowerCase()
  const akun = akunStore.ambil().find((a) => a.email === surel)
  const galat = { kolom: 'sandi', pesan: 'Kata sandi tidak cocok dengan email ini.' }
  if (!akun) return { galat }
  const hasil = await hash(sandi, dariBase64(akun.garam))
  if (hasil !== akun.sandiHash) return { galat }
  const tujuan = tujuanSetelahMasuk(warungStore.ambil(), barangStore.ambil())
  if (tujuan === '/beranda' && !warungStore.ambil().onboardingSelesai) {
    warungStore.ubah((w) => ({ ...w, onboardingSelesai: true }))
  }
  sesiStore.atur({ akunId: akun.id })
  return { akun, tujuan }
}

export function langkahOnboarding(warung) {
  const lengkap = String(warung?.nama ?? '').trim() !== '' && String(warung?.lokasi ?? '').trim() !== ''
  return lengkap ? '/onboarding/barang' : '/onboarding/warung'
}

export function tujuanSetelahMasuk(warung, barang) {
  if (warung?.onboardingSelesai) return '/beranda'
  const langkah = langkahOnboarding(warung)
  return langkah === '/onboarding/barang' && barang.length > 0 ? '/beranda' : langkah
}

export function keluar() {
  sesiStore.atur(null)
}

export function ubahNamaAkun(nama) {
  const sesi = sesiStore.ambil()
  const bersih = String(nama ?? '').trim()
  if (!sesi || !bersih) return null
  akunStore.ubah((daftar) => daftar.map((a) => (a.id === sesi.akunId ? { ...a, nama: bersih } : a)))
  return bersih
}

export function hapusDataWarung() {
  barangStore.atur([])
  antreanStore.atur([])
  penjualanStore.atur([])
  masukStore.atur([])
  prediksiStore.atur([])
  stokMerekStore.atur([])
  penyesuaianStore.atur([])
  warungStore.ubah((w) => ({ ...w, onboardingSelesai: false }))
}

export async function hapusAkun(sandi) {
  const sesi = sesiStore.ambil()
  const akun = akunStore.ambil().find((a) => a.id === sesi?.akunId)
  if (!akun) return { galat: 'Kata sandi tidak cocok.' }
  const hasil = await hash(sandi, dariBase64(akun.garam))
  if (hasil !== akun.sandiHash) return { galat: 'Kata sandi tidak cocok.' }
  const kunci = []
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i)
    if (k && k.startsWith('sowara.v1.')) kunci.push(k)
  }
  kunci.forEach((k) => window.localStorage.removeItem(k))
  return { berhasil: true }
}

export function simpanWarung(data) {
  warungStore.ubah((w) => ({ ...w, ...data }))
}

export async function buatHash(sandi, garamBytes) {
  return hash(sandi, garamBytes)
}

export { ke64 }
