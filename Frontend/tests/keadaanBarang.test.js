import test from 'node:test'
import assert from 'node:assert/strict'
import {
  alasanHapusBarang,
  alasanPilihSemua,
  alasanSelesaiTambah,
  alasanSimpanMerek,
  alasanTambahKatalog,
  galatTindakan,
  keadaanGrid,
  pesanDihapus,
  pesanKeadaan,
} from '../src/lib/keadaanBarang.js'
import { onlineSekarang } from '../src/lib/status.js'

const dasar = { siap: true, galat: undefined, jumlahDaftar: 5, jumlahTampil: 5, kueri: '', kategori: null }

test('keadaanGrid memilih keadaan yang tepat', () => {
  assert.equal(keadaanGrid({ ...dasar, siap: false }), 'muat')
  assert.equal(keadaanGrid({ ...dasar, galat: 'x' }), 'galat')
  assert.equal(keadaanGrid({ ...dasar, jumlahDaftar: 0, jumlahTampil: 0 }), 'kosong')
  assert.equal(keadaanGrid(dasar), 'isi')
  assert.equal(keadaanGrid({ ...dasar, jumlahTampil: 0, kueri: 'zzz' }), 'tak-ditemukan')
  assert.equal(keadaanGrid({ ...dasar, jumlahTampil: 0, kategori: 'minuman' }), 'kategori-kosong')
})

test('pesanKeadaan memakai teks stage 1 dan menyebut langkah berikutnya', () => {
  assert.equal(pesanKeadaan('tak-ditemukan'), 'Barang tidak ditemukan. Coba kata lain.')
  assert.match(pesanKeadaan('kosong'), /Pilih barang dari daftar/)
  assert.match(pesanKeadaan('kategori-kosong'), /Pilih kategori lain/)
  assert.equal(pesanKeadaan('isi'), null)
})

test('alasan tombol terkunci', () => {
  assert.ok(alasanHapusBarang(0))
  assert.equal(alasanHapusBarang(2), null)
  assert.ok(alasanPilihSemua(0))
  assert.equal(alasanPilihSemua(3), null)
  assert.ok(alasanSelesaiTambah(0))
  assert.equal(alasanSelesaiTambah(1), null)
  assert.ok(alasanTambahKatalog({ siap: false, online: true }))
  assert.match(alasanTambahKatalog({ siap: true, online: false }), /offline/)
  assert.equal(alasanTambahKatalog({ siap: true, online: true }), null)
})

test('alasanSimpanMerek berurutan menurut prioritas', () => {
  const ok = { sibuk: false, online: true, berubah: true, galatInput: false }
  assert.equal(alasanSimpanMerek(ok), null)
  assert.match(alasanSimpanMerek({ ...ok, sibuk: true }), /menyimpan/)
  assert.match(alasanSimpanMerek({ ...ok, online: false }), /internet/)
  assert.match(alasanSimpanMerek({ ...ok, galatInput: true }), /Perbaiki/)
  assert.match(alasanSimpanMerek({ ...ok, berubah: false }), /Ubah stok/)
})

test('pesanDihapus menyebut nama barang', () => {
  assert.equal(pesanDihapus(['Beras']), 'Beras dihapus dari daftar')
  assert.equal(pesanDihapus(['A', 'B']), '2 barang dihapus dari daftar')
})

test('galatTindakan spesifik, tidak pernah polos', () => {
  assert.match(galatTindakan(new Error('x'), 'Menambah barang', false), /offline/)
  assert.match(galatTindakan(new Error('Failed to fetch'), 'Menambah barang', true), /server tidak terjangkau/)
  assert.match(galatTindakan(new Error('Nama sudah ada.'), 'Menambah barang', true), /Nama sudah ada/)
  assert.doesNotMatch(galatTindakan(new Error(''), 'Menyimpan stok', true), /^Terjadi kesalahan$/)
})

test('onlineSekarang mengikuti navigator.onLine', () => {
  assert.equal(onlineSekarang({ onLine: false }), false)
  assert.equal(onlineSekarang({ onLine: true }), true)
  assert.equal(onlineSekarang({}), true)
})
