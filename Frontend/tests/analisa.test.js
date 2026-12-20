import { test } from 'node:test'
import assert from 'node:assert/strict'

const t = await import('../src/lib/tanggal.js')
const { getAnalisa7Hari, irisanPai, jalurIrisan, skalaSumbu, uangHari } = await import('../src/lib/analisa7.js')
const { ambilPrediksi } = await import('../src/lib/prediksi.js')
const aturan = await import('../src/lib/transaksiAturan.js')

const KINI = Date.parse('2026-12-20T17:30:00.000Z')

test('hari ini memakai WIB, bukan UTC', () => {
  assert.equal(t.hariIni(KINI), '2026-12-21')
  assert.equal(t.geser('2026-12-01', -1), '2026-11-30')
  assert.equal(t.tanggalPendek('2026-12-14'), '14 Des')
  assert.equal(t.tanggalHariBulan('2026-12-18'), '18 Desember')
})

test('tanggal tidak sah atau di masa depan dialihkan ke hari ini', () => {
  assert.deepEqual(t.tanggalHarian('', KINI), { tanggal: '2026-12-21', alihkan: false })
  assert.deepEqual(t.tanggalHarian('?tanggal=2026-12-18', KINI), { tanggal: '2026-12-18', alihkan: false })
  for (const salah of ['2026-12-22', '2026-02-30', '18-12-2026', 'abc']) {
    assert.deepEqual(t.tanggalHarian(`?tanggal=${salah}`, KINI), { tanggal: '2026-12-21', alihkan: true }, salah)
  }
})

test('kalender mulai Senin dan mematikan tanggal depan', () => {
  const sel = t.kalender('2026-12', KINI)
  assert.equal(sel[0], null)
  assert.equal(sel[1].tanggal, '2026-12-01')
  assert.equal(sel.filter(Boolean).length, 31)
  assert.equal(sel.find((s) => s?.tanggal === '2026-12-21').mati, false)
  assert.equal(sel.find((s) => s?.tanggal === '2026-12-22').mati, true)
  assert.equal(t.geserBulan('2026-01', -1), '2025-12')
  assert.equal(t.gerakFokus('2026-12-18', 'ArrowDown', KINI), '2026-12-18')
  assert.equal(t.gerakFokus('2026-12-18', 'ArrowUp', KINI), '2026-12-11')
  assert.equal(t.gerakFokus('2026-12-01', 'ArrowLeft', KINI), '2026-11-30')
  assert.equal(t.gerakFokus('2026-12-21', 'ArrowRight', KINI), '2026-12-21')
})

test('deret 7 hari: urut lama ke baru, hanya yang terkonfirmasi', async () => {
  const dipanggil = []
  const hasil = await getAnalisa7Hari({
    akhir: '2026-12-20',
    ambil: async (tanggal) => {
      dipanggil.push(tanggal)
      return { pembelian: { terkonfirmasi: 1, belum_dikonfirmasi: 5 }, penjualan: { terkonfirmasi: Number(tanggal.slice(8)) } }
    },
  })
  assert.equal(dipanggil.length, 7)
  assert.deepEqual(hasil[0], { tanggal: '2026-12-14', masuk: 1, terjual: 14 })
  assert.deepEqual(hasil[6], { tanggal: '2026-12-20', masuk: 1, terjual: 20 })
})

test('sumbu Y punya maksimum dan langkah yang rapi', () => {
  assert.deepEqual(skalaSumbu(0), { maks: 4, garis: [1, 2, 3, 4] })
  assert.deepEqual(skalaSumbu(9), { maks: 10, garis: [5, 10] })
  assert.deepEqual(skalaSumbu(38), { maks: 40, garis: [10, 20, 30, 40] })
  assert.equal(skalaSumbu(1234).maks, 1500)
})

test('pai: kosong, satu sisi penuh, dan seimbang', () => {
  assert.deepEqual(irisanPai(0, 0), { kosong: true })
  assert.deepEqual(irisanPai(5, 0), { kosong: false, masuk: 1, penuh: 'masuk' })
  assert.deepEqual(irisanPai(0, 2), { kosong: false, masuk: 0, penuh: 'terjual' })
  assert.deepEqual(irisanPai(13, 13), { kosong: false, masuk: 0.5, penuh: null })
  assert.equal(jalurIrisan(0.5), 'M 100 100 L 100 0 A 100 100 0 0 0 100 200 Z')
})

test('uang satu hari: keuntungan = penjualan - pembelian, masuk tanpa harga beli tidak dihitung', () => {
  const baris = [
    { id: 1, barang_id: 1, jumlah: 3, satuan: 'kg', jenis: 'terjual', total: 555000 },
    { id: 2, barang_id: 1, jumlah: 3, satuan: 'kg', jenis: 'masuk', total: 450000 },
    { id: 3, barang_id: 2, jumlah: 1, satuan: null, jenis: 'masuk', total: 0 },
  ]
  assert.deepEqual(uangHari(baris), { penjualan: 555000, pembelian: 450000, keuntungan: 105000, tanpaHargaBeli: true })
  assert.deepEqual(uangHari([baris[2]]), { penjualan: 0, pembelian: null, keuntungan: 0, tanpaHargaBeli: true })
  assert.equal(aturan.nilaiItem(aturan.dariTersimpan(baris[2]), []), null)
})

const jawabanPrediksi = {
  horizonHari: 7,
  barang: [
    { barangId: 1, nama: 'gula pasir', satuan: 'kg', stok: 5, kebutuhan: 21, hariTersisa: 1.7, saranBeli: 21, dataKurang: false },
    { barangId: 2, nama: 'teh', satuan: 'botol', stok: 0, kebutuhan: 0, hariTersisa: null, saranBeli: 0, dataKurang: true },
  ],
}

test('prediksi: 200, kosong, 404, 501, dan gagal jaringan', async () => {
  const ada = await ambilPrediksi(async () => jawabanPrediksi)
  assert.equal(ada.status, 'ada')
  assert.equal(ada.horizon, 7)
  assert.deepEqual(ada.baris[0], { id: 1, nama: 'gula pasir', satuan: 'kg', stok: 5, prediksi: 21, cukup: 1.7, saran: 21, dataKurang: false })
  assert.equal((await ambilPrediksi(async () => ({ horizonHari: 7, barang: [] }))).status, 'kosong')
  for (const status of [404, 501]) {
    const gagal = async () => { throw Object.assign(new Error('x'), { status }) }
    assert.equal((await ambilPrediksi(gagal)).status, 'belum')
  }
  await assert.rejects(ambilPrediksi(async () => { throw new Error('putus') }), /putus/)
  await assert.rejects(ambilPrediksi(async () => ({ aneh: true })), /tidak dikenali/)
})
