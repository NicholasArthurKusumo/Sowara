import assert from 'node:assert/strict'
import test from 'node:test'
import { pilihBanner } from '../src/lib/banner.js'
import { statusStok } from '../src/lib/statusStok.js'

const daftar = [
  { id: 1, nama: 'Beras', stok: 20 },
  { id: 2, nama: 'Gula', stok: 3 },
]

test('banner stok sedikit saat ada barang dengan saran beli', () => {
  const prediksi = {
    status: 'ada',
    baris: [
      { id: 1, saran: 4, dataKurang: false },
      { id: 2, saran: 0, dataKurang: false },
    ],
  }
  const hasil = pilihBanner({ prediksi, daftar })
  assert.equal(hasil.varian, 'sedikit')
  assert.deepEqual(hasil.barang.map((b) => b.id), [1])
  assert.equal(hasil.sumber, 'prediksi')
})

test('banner aman saat tidak ada saran beli, walau stok kecil kalau prediksi menyatakan cukup', () => {
  const prediksi = {
    status: 'ada',
    baris: [
      { id: 1, saran: 0, dataKurang: false },
      { id: 2, saran: 0, dataKurang: false },
    ],
  }
  assert.equal(pilihBanner({ prediksi, daftar }).varian, 'aman')
})

test('prediksi belum tersedia memakai cadangan stok di bawah 5', () => {
  const hasil = pilihBanner({ prediksi: { status: 'belum', baris: [] }, daftar })
  assert.equal(hasil.varian, 'sedikit')
  assert.deepEqual(hasil.barang.map((b) => b.id), [2])
  assert.equal(hasil.sumber, 'cadangan')
  assert.equal(pilihBanner({ prediksi: null, daftar: [{ id: 1, stok: 5 }] }).varian, 'aman')
})

test('barang dengan dataKurang memakai cadangan stok di bawah 5 per barang', () => {
  const prediksi = {
    status: 'ada',
    baris: [
      { id: 1, saran: 0, dataKurang: false },
      { id: 2, saran: 0, dataKurang: true },
    ],
  }
  assert.deepEqual(pilihBanner({ prediksi, daftar }).barang.map((b) => b.id), [2])
})

test('status stok: habis varian 5, cukup varian 2, menipis varian 3', () => {
  const p = (prediksi, saran, dataKurang = false) => ({ prediksi, saran, dataKurang })
  assert.equal(statusStok({ stok: 0, prediksi: p(10, 10) }).varian, 5)
  assert.equal(statusStok({ stok: 12, prediksi: p(10, 0) }).varian, 2)
  assert.equal(statusStok({ stok: 10, prediksi: p(10, 0) }).varian, 2)
  const menipis = statusStok({ stok: 4, prediksi: p(10, 6) })
  assert.equal(menipis.varian, 3)
  assert.equal(menipis.saran, 6)
})

test('status stok netral tanpa prediksi atau dengan dataKurang, habis tetap varian 5', () => {
  assert.equal(statusStok({ stok: 8, prediksi: null }).varian, 'netral')
  assert.equal(statusStok({ stok: 8, prediksi: { prediksi: 10, saran: 2, dataKurang: true } }).varian, 'netral')
  assert.equal(statusStok({ stok: 0, prediksi: null }).varian, 5)
  assert.equal(statusStok({ stok: 0, prediksi: { prediksi: 10, saran: 10, dataKurang: true } }).saran, null)
})
