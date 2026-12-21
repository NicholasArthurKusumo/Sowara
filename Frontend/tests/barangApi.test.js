import assert from 'node:assert/strict'
import test from 'node:test'
import { cariKatalogNama, namaMerek, namaSudahAda, petakanBarang, petakanDaftar, stokTanpaMerek } from '../src/lib/barangApi.js'

const BERAS = {
  id: 7,
  nama: 'Beras',
  satuan: 'kg',
  harga: 15000,
  hargaBeli: 13000,
  stok: 20,
  stok_merek: [
    { merek_id: 'Rojolele', stok: 8 },
    { merek_id: 'M-pandan-wangi', stok: 5.5 },
  ],
}

test('memetakan stok, harga, dan harga beli dari API', () => {
  const kartu = petakanBarang(BERAS)
  assert.equal(kartu.id, 7)
  assert.equal(kartu.nama, 'Beras')
  assert.equal(kartu.label, 'Beras')
  assert.equal(kartu.satuan, 'kg')
  assert.equal(kartu.harga, 15000)
  assert.equal(kartu.hargaBeli, 13000)
  assert.equal(kartu.stok, 20)
})

test('mengambil kategori, foto, dan produkId dari katalog berdasarkan nama', () => {
  const kartu = petakanBarang(BERAS)
  assert.equal(kartu.produkId, 'P-beras')
  assert.deepEqual(kartu.kategori, ['bahan-makanan-mentah'])
  assert.ok(kartu.foto)
  assert.ok(kartu.katalog)
})

test('mencocokkan nama katalog tanpa membedakan huruf besar dan alias', () => {
  assert.equal(cariKatalogNama('  beras ')?.produkId, 'P-beras')
  assert.equal(cariKatalogNama('telur')?.produkId, 'P-telur-ayam-ras')
  assert.equal(cariKatalogNama(''), null)
  assert.equal(cariKatalogNama(null), null)
})

test('stok per merek memakai nama merek dari nama maupun id katalog', () => {
  const kartu = petakanBarang(BERAS)
  assert.deepEqual(kartu.stokMerek, [
    { merekId: 'Rojolele', nama: 'Rojolele', stok: 8 },
    { merekId: 'M-pandan-wangi', nama: 'Pandan Wangi', stok: 5.5 },
  ])
})

test('nama merek yang tidak dikenal tetap tampil apa adanya', () => {
  assert.equal(namaMerek('Merek Warung', null), 'Merek Warung')
  assert.equal(namaMerek('M-merek-baru', null), 'merek baru')
  assert.equal(namaMerek('Tanpa Merek', null), 'Tanpa Merek')
})

test('harga beli null tetap null dan tidak dianggap nol', () => {
  const kartu = petakanBarang({ ...BERAS, hargaBeli: null })
  assert.equal(kartu.hargaBeli, null)
  assert.equal(petakanBarang({ ...BERAS, hargaBeli: undefined }).hargaBeli, null)
  assert.equal(petakanBarang({ ...BERAS, hargaBeli: 0 }).hargaBeli, 0)
})

test('barang tanpa kecocokan katalog tetap bisa ditampilkan', () => {
  const kartu = petakanBarang({
    id: 99,
    nama: 'Kue Buatan Ibu',
    satuan: 'buah',
    harga: 2000,
    hargaBeli: null,
    stok: 3,
    stok_merek: [],
  })
  assert.equal(kartu.produkId, null)
  assert.equal(kartu.katalog, null)
  assert.equal(kartu.foto, null)
  assert.deepEqual(kartu.kategori, [])
  assert.deepEqual(kartu.stokMerek, [])
  assert.equal(kartu.nama, 'Kue Buatan Ibu')
})

test('stok_merek yang hilang dari respons dianggap kosong', () => {
  const { stok_merek, ...tanpa } = BERAS
  assert.deepEqual(petakanBarang(tanpa).stokMerek, [])
  assert.equal(stok_merek.length, 2)
})

test('stok tanpa merek adalah sisa total dikurangi stok per merek, tidak pernah negatif', () => {
  assert.equal(stokTanpaMerek(petakanBarang(BERAS)), 6.5)
  assert.equal(stokTanpaMerek(petakanBarang({ ...BERAS, stok: 10 })), 0)
  assert.equal(stokTanpaMerek(petakanBarang({ ...BERAS, stok_merek: [] })), 20)
})

test('memetakan daftar dan menangani respons kosong', () => {
  assert.equal(petakanDaftar([BERAS, { ...BERAS, id: 8, nama: 'Gula pasir' }]).length, 2)
  assert.deepEqual(petakanDaftar([]), [])
  assert.deepEqual(petakanDaftar(undefined), [])
})

test('mendeteksi nama yang sudah ada tanpa membedakan huruf besar', () => {
  const daftar = petakanDaftar([BERAS])
  assert.equal(namaSudahAda(daftar, 'beras'), true)
  assert.equal(namaSudahAda(daftar, ' BERAS '), true)
  assert.equal(namaSudahAda(daftar, 'Gula pasir'), false)
})
