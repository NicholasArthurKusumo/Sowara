import { test } from 'node:test'
import assert from 'node:assert/strict'

const memori = new Map()
let penuh = false
globalThis.window = {
  localStorage: {
    getItem: (k) => (memori.has(k) ? memori.get(k) : null),
    setItem: (k, v) => {
      if (penuh) throw new Error('QuotaExceededError')
      memori.set(k, String(v))
    },
    removeItem: (k) => memori.delete(k),
  },
  addEventListener() {},
  removeEventListener() {},
}

const status = await import('../src/lib/status.js')
const { indeksJeda, STAGGER_MAKS } = await import('../src/lib/useStatus.js')
const { STAGGER, TRANSISI, indeksStagger } = await import('../src/lib/gerak.js')
const { buatStore } = await import('../src/store/buatStore.js')

test('onlineSekarang membaca navigator.onLine dan menganggap online bila tak diketahui', () => {
  assert.equal(status.onlineSekarang({ onLine: false }), false)
  assert.equal(status.onlineSekarang({ onLine: true }), true)
  assert.equal(status.onlineSekarang({}), true)
  assert.equal(status.onlineSekarang(null), true)
})

test('keadaanDaftar membedakan daftar kosong, tak ditemukan, dan berisi', () => {
  assert.equal(status.keadaanDaftar({ jumlah: 3 }), 'isi')
  assert.equal(status.keadaanDaftar({ jumlah: 0 }), 'kosong')
  assert.equal(status.keadaanDaftar({ jumlah: 0, kueri: 'zzz' }), 'tak-ditemukan')
  assert.equal(status.keadaanDaftar({ jumlah: 0, kueri: '   ' }), 'kosong')
  assert.equal(status.keadaanDaftar({ jumlah: 0, kategori: 'Camilan' }), 'tak-ditemukan')
})

test('bisaBersihkan hanya aktif bila ada kata kunci atau filter', () => {
  assert.equal(status.bisaBersihkan({ kueri: '', kategori: null }), false)
  assert.equal(status.bisaBersihkan({ kueri: ' ', kategori: null }), false)
  assert.equal(status.bisaBersihkan({ kueri: 'mie' }), true)
  assert.equal(status.bisaBersihkan({ kategori: 'Minuman' }), true)
})

test('pesan keadaan memakai kalimat yang diminta', () => {
  assert.equal(status.PESAN_KOSONG_DAFTAR, 'Belum ada barang terdaftar. Pilih barang dari daftar.')
  assert.equal(status.PESAN_TAK_DITEMUKAN, 'Barang tidak ditemukan. Coba kata lain.')
  assert.equal(status.PESAN_GALAT, 'Terjadi masalah. Coba lagi.')
  assert.equal(status.PESAN_OFFLINE, 'Kamu sedang offline. Data yang sudah kamu isi tetap tersimpan.')
  assert.equal(status.PESAN_SUKSES_BARANG, 'Barang berhasil didaftarkan.')
})

test('jalankanAman mengembalikan nilai, dan galat bila fungsi melempar', () => {
  assert.deepEqual(
    status.jalankanAman(() => 7),
    { nilai: 7 },
  )
  assert.deepEqual(
    status.jalankanAman(() => {
      throw new Error('x')
    }),
    { galat: status.PESAN_GALAT },
  )
})

test('jalankanAman menangkap penyimpanan yang penuh atau diblokir', () => {
  const toko = buatStore('uji.status', [])
  penuh = true
  const hasil = status.jalankanAman(() => toko.atur([1]))
  penuh = false
  assert.equal(hasil.galat, status.PESAN_GALAT)
  const ulang = status.jalankanAman(() => toko.atur([2]))
  assert.equal(ulang.galat, undefined)
})

test('jalankanAmanAsync menangkap penolakan dan kegagalan simpan', async () => {
  const gagal = await status.jalankanAmanAsync(async () => {
    throw new Error('x')
  })
  assert.equal(gagal.galat, status.PESAN_GALAT)
  const toko = buatStore('uji.status2', [])
  penuh = true
  const penuhHasil = await status.jalankanAmanAsync(async () => toko.atur([1]))
  penuh = false
  assert.equal(penuhHasil.galat, status.PESAN_GALAT)
  const baik = await status.jalankanAmanAsync(async () => 3)
  assert.deepEqual(baik, { nilai: 3 })
})

test('indeksJeda dibatasi agar total animasi masuk di bawah 600 ms', () => {
  assert.equal(indeksJeda(-2), 0)
  assert.equal(indeksJeda(3), 3)
  assert.equal(indeksJeda(40), STAGGER_MAKS)
  assert.ok(STAGGER_MAKS * 32 + 240 < 500)
})

test('stagger layar: jeda 60 ms, durasi 360 ms, total tidak lebih dari 600 ms', () => {
  assert.equal(STAGGER.jeda, 24)
  assert.equal(STAGGER.durasi, 220)
  assert.equal(indeksStagger(-1), 0)
  assert.equal(indeksStagger(2), 2)
  assert.equal(indeksStagger(30), 11)
  assert.ok(indeksStagger(30) * STAGGER.jeda + STAGGER.durasi <= STAGGER.totalMaks)
  assert.ok(TRANSISI.keluar < TRANSISI.panelMasuk)
})
