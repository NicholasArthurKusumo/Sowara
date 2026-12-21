import assert from 'node:assert/strict'
import test from 'node:test'
import { batangRentang, irisanHari, jalurBusur, modelGrafik } from '../src/lib/riwayatAgregat.js'

test('1 hari: irisan per jenis transaksi dengan proporsi dari jumlah kejadian', () => {
  const hasil = irisanHari({ terjual: 2, masuk: 1, habis: 1, penyesuaian: 0 })
  assert.equal(hasil.total, 4)
  assert.deepEqual(hasil.irisan.map((i) => i.kunci), ['terjual', 'masuk', 'habis'])
  assert.equal(hasil.irisan[0].mulai, 0)
  assert.equal(hasil.irisan[0].akhir, 0.5)
  assert.equal(hasil.irisan.at(-1).akhir, 1)
})

test('1 hari: tanpa kejadian dianggap kosong, satu jenis saja menjadi lingkaran penuh', () => {
  assert.equal(irisanHari({}).kosong, true)
  const penuh = irisanHari({ habis: 3 })
  assert.equal(penuh.irisan[0].penuh, true)
})

test('jalurBusur memakai busur besar di atas setengah lingkaran', () => {
  assert.match(jalurBusur(0, 0.25), /A 100 100 0 0 1 200 100/)
  assert.match(jalurBusur(0, 0.75), / 0 1 1 /)
})

test('1 minggu: satu batang per hari dengan skala sumbu dari nilai tertinggi', () => {
  const titik = Array.from({ length: 7 }, (_, i) => ({
    mulai: `2026-12-${String(15 + i).padStart(2, '0')}`,
    akhir: `2026-12-${String(15 + i).padStart(2, '0')}`,
    masuk: i === 6 ? 38 : 0,
    terjual: i,
  }))
  const hasil = batangRentang('minggu', titik)
  assert.equal(hasil.batang.length, 7)
  assert.equal(hasil.batang[0].label, '15 Des')
  assert.equal(hasil.tertinggi, 38)
  assert.ok(hasil.maks >= 38)
  assert.equal(hasil.kosong, false)
})

test('1 bulan: empat kelompok mingguan berlabel rentang tanggal', () => {
  const titik = [
    { mulai: '2026-11-24', akhir: '2026-11-30', masuk: 0, terjual: 5 },
    { mulai: '2026-12-01', akhir: '2026-12-07', masuk: 0, terjual: 0 },
    { mulai: '2026-12-08', akhir: '2026-12-14', masuk: 0, terjual: 9 },
    { mulai: '2026-12-15', akhir: '2026-12-21', masuk: 14, terjual: 4.5 },
  ]
  const hasil = modelGrafik({ rentang: 'bulan', titik })
  assert.equal(hasil.batang.length, 4)
  assert.equal(hasil.batang[0].label, '24 Nov - 30 Nov')
  assert.equal(modelGrafik({ rentang: 'bulan', titik: [] }).kosong, true)
  assert.equal(modelGrafik({ rentang: 'hari', kejadian: { terjual: 1 } }).rentang, 'hari')
  assert.equal(modelGrafik(null), null)
})
