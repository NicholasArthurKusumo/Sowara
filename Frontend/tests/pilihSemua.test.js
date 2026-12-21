import assert from 'node:assert/strict'
import test from 'node:test'
import { alihPilihan, pilihSemua, semuaTerpilih } from '../src/lib/pilihSemua.js'
import { cocokKueri, saringBarang } from '../src/lib/saringBarang.js'

const DAFTAR = [
  { id: 1, nama: 'Gula pasir', kategori: ['bumbu-dapur'] },
  { id: 2, nama: 'Garam', kategori: ['bumbu-dapur'] },
  { id: 3, nama: 'Beras', kategori: ['bahan-makanan-mentah'] },
  { id: 4, nama: 'Teh Botol', kategori: ['minuman-botolan'] },
]

test('pilih semua tanpa kategori memilih seluruh daftar', () => {
  assert.deepEqual(pilihSemua(DAFTAR), [1, 2, 3, 4])
})

test('pilih semua dengan kategori hanya memilih barang kategori itu', () => {
  assert.deepEqual(pilihSemua(DAFTAR, { kategori: 'bumbu-dapur' }), [1, 2])
})

test('pilih semua dengan kategori dan pencarian memakai keduanya', () => {
  assert.deepEqual(pilihSemua(DAFTAR, { kategori: 'bumbu-dapur', kueri: 'gula' }), [1])
})

test('pilih semua tanpa kategori tetap menghormati pencarian yang sedang tampil', () => {
  assert.deepEqual(pilihSemua(DAFTAR, { kueri: 'beras' }), [3])
})

test('klik kartu menukar pilihan', () => {
  assert.deepEqual(alihPilihan([1], 2), [1, 2])
  assert.deepEqual(alihPilihan([1, 2], 1), [2])
})

test('semuaTerpilih mengikuti saringan aktif', () => {
  assert.equal(semuaTerpilih(DAFTAR, [1, 2], { kategori: 'bumbu-dapur' }), true)
  assert.equal(semuaTerpilih(DAFTAR, [1], { kategori: 'bumbu-dapur' }), false)
  assert.equal(semuaTerpilih([], [], {}), false)
})

test('pencarian tidak peduli huruf besar dan aksen, mencakup label kategori', () => {
  assert.equal(cocokKueri({ nama: 'Café Latte', kategori: [] }, 'CAFE'), true)
  assert.equal(cocokKueri({ nama: 'Garam', kategori: ['bumbu-dapur'] }, 'bumbu'), true)
  assert.equal(cocokKueri({ nama: 'Garam', kategori: ['bumbu-dapur'] }, 'sabun'), false)
  assert.deepEqual(saringBarang(DAFTAR, { kueri: 'BUMBU DAPUR' }).map((b) => b.id), [1, 2])
  assert.deepEqual(saringBarang(DAFTAR, { kategori: 'minuman-botolan' }).map((b) => b.id), [4])
})
