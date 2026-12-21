import { test } from 'node:test'
import assert from 'node:assert/strict'

const memori = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (memori.has(k) ? memori.get(k) : null),
    setItem: (k, v) => memori.set(k, String(v)),
    removeItem: (k) => memori.delete(k),
  },
  location: { search: '' },
  matchMedia: () => ({ matches: false }),
  addEventListener() {},
  removeEventListener() {},
}

const { pengaturanStore } = await import('../src/store/index.js')
const pengaturan = await import('../src/services/pengaturan.js')
const jendela = await import('../src/lib/jendelaData.js')
const t = await import('../src/lib/tanggal.js')
const { keputusanOtomatis } = await import('../src/lib/konfirmasiOtomatis.js')
const { buatDrafStore, buatTeksStore, KUNCI_DRAF, KUNCI_TEKS } = await import('../src/lib/drafStore.js')
const { hapusSemuaTransaksi } = await import('../src/services/dataWarung.js')

const KINI = Date.parse('2026-12-20T05:00:00.000Z')

test('pengaturan awal: efek otomatis, konfirmasi otomatis mati, simpan 1 bulan mati', () => {
  assert.deepEqual(pengaturanStore.ambil(), { efek: 'otomatis', konfirmasiOtomatis: false, simpanSebulan: false })
})

test('mengubah satu pengaturan menjaga yang lain dan tersimpan di localStorage', () => {
  pengaturan.aturPengaturan({ konfirmasiOtomatis: true })
  assert.equal(pengaturanStore.ambil().konfirmasiOtomatis, true)
  assert.equal(pengaturanStore.ambil().simpanSebulan, false)
  assert.deepEqual(JSON.parse(memori.get('sowara.v1.pengaturan')), { efek: 'otomatis', konfirmasiOtomatis: true, simpanSebulan: false })
  pengaturan.aturPengaturan({ konfirmasiOtomatis: false })
})

test('ganti efek bolak-balik antara ringan dan penuh', () => {
  assert.equal(pengaturan.efekMenyala(pengaturanStore.ambil().efek), true)
  pengaturan.gantiEfek()
  assert.equal(pengaturanStore.ambil().efek, 'ringan')
  assert.equal(pengaturan.efekMenyala('ringan'), false)
  pengaturan.gantiEfek()
  assert.equal(pengaturanStore.ambil().efek, 'penuh')
  assert.equal(pengaturan.efekMenyala('penuh'), true)
})

test('menyalakan simpan 1 bulan tidak menghapus apa pun di penyimpanan', () => {
  memori.set('sowara.v1.penjualan', JSON.stringify([{ waktu: 1 }]))
  memori.set('sowara.v1.masuk', JSON.stringify([{ waktu: 1 }]))
  pengaturan.aturPengaturan({ simpanSebulan: true })
  assert.equal(JSON.parse(memori.get('sowara.v1.penjualan')).length, 1)
  assert.equal(JSON.parse(memori.get('sowara.v1.masuk')).length, 1)
  assert.equal(pengaturanStore.ambil().simpanSebulan, true)
  pengaturan.aturPengaturan({ simpanSebulan: false })
})

test('jendela 30 hari: tanggal terawal hanya ada bila pengaturan aktif', () => {
  assert.equal(jendela.tanggalTerawal(false, KINI), null)
  assert.equal(jendela.tanggalTerawal(true, KINI), '2026-11-21')
  assert.equal(jendela.tanggalTerawal(true, Date.parse('2027-01-10T05:00:00.000Z')), '2026-12-12')
  assert.equal(jendela.tanggalTerawal(true, Date.parse('2026-03-05T05:00:00.000Z')), '2026-02-04')
  assert.equal(jendela.HARI_TAMPIL, 30)
})

test('tanggal sebelum terawal dialihkan ke hari ini, tanpa batas tidak berubah', () => {
  assert.deepEqual(t.tanggalHarian('?tanggal=2026-11-20', KINI, '2026-11-21'), { tanggal: '2026-12-20', alihkan: true })
  assert.deepEqual(t.tanggalHarian('?tanggal=2026-11-21', KINI, '2026-11-21'), { tanggal: '2026-11-21', alihkan: false })
  assert.deepEqual(t.tanggalHarian('?tanggal=2026-01-01', KINI, null), { tanggal: '2026-01-01', alihkan: false })
})

test('minggu harus seluruhnya berada di dalam jendela', () => {
  assert.deepEqual(t.akhirMinggu('?akhir=2026-11-27', KINI, '2026-11-21'), { tanggal: '2026-11-27', alihkan: false })
  assert.deepEqual(t.akhirMinggu('?akhir=2026-11-26', KINI, '2026-11-21'), { tanggal: '2026-12-20', alihkan: true })
})

test('kalender mematikan tanggal sebelum terawal dan sesudah hari ini', () => {
  const sel = t.kalender('2026-11', KINI, '2026-11-21').filter(Boolean)
  assert.equal(sel.find((s) => s.tanggal === '2026-11-20').mati, true)
  assert.equal(sel.find((s) => s.tanggal === '2026-11-21').mati, false)
  assert.equal(sel.find((s) => s.tanggal === '2026-11-30').mati, false)
  const des = t.kalender('2026-12', KINI, '2026-11-21').filter(Boolean)
  assert.equal(des.find((s) => s.tanggal === '2026-12-20').mati, false)
  assert.equal(des.find((s) => s.tanggal === '2026-12-21').mati, true)
  assert.equal(t.kalender('2026-11', KINI).filter(Boolean).every((s) => !s.mati), true)
})

test('fokus kalender berhenti di tanggal terawal', () => {
  assert.equal(t.gerakFokus('2026-11-21', 'ArrowLeft', KINI, '2026-11-21'), '2026-11-21')
  assert.equal(t.gerakFokus('2026-11-22', 'ArrowLeft', KINI, '2026-11-21'), '2026-11-21')
  assert.equal(t.gerakFokus('2026-11-25', 'ArrowUp', KINI, '2026-11-21'), '2026-11-25')
})

const item = (uid, lain) => ({ uid, id: null, barangId: 1, barangNama: 'indomie', jenis: 'terjual', jumlah: 2, satuan: 'bungkus', perluKonfirmasi: false, alasan: null, alasanServer: null, ...lain })
const BARANG = [{ id: 1, nama: 'indomie', satuan: 'bungkus' }]

test('konfirmasi otomatis mati: tidak melakukan apa pun', () => {
  assert.equal(keputusanOtomatis({ aktif: false, kelompokId: 'k', items: [item('a', { id: 1 })], barang: BARANG }), null)
})

test('semua baris yakin: konfirmasi per kelompok', () => {
  const hasil = keputusanOtomatis({ aktif: true, kelompokId: 'k1', items: [item('a', { id: 1 }), item('b', { id: 2 })], barang: BARANG })
  assert.deepEqual(hasil, { kelompokId: 'k1' })
})

test('baris ragu tidak dikonfirmasi: hanya baris yakin yang dikirim per id', () => {
  const hasil = keputusanOtomatis({
    aktif: true,
    kelompokId: 'k1',
    items: [item('a', { id: 1 }), item('b', { id: 2, perluKonfirmasi: true, alasan: 'dicocokkan sebagian dengan indomie' }), item('c', { id: 3, alasanServer: 'merek ambigu' })],
    barang: BARANG,
  })
  assert.deepEqual(hasil, { ids: [1] })
})

test('semua ragu atau belum terkirim: tidak ada yang dikonfirmasi', () => {
  assert.equal(keputusanOtomatis({ aktif: true, kelompokId: 'k', items: [item('a', { id: 1, alasanServer: 'barang tidak ditemukan' })], barang: BARANG }), null)
  assert.equal(keputusanOtomatis({ aktif: true, kelompokId: 'k', items: [item('a', { id: null })], barang: BARANG }), null)
  assert.equal(keputusanOtomatis({ aktif: true, kelompokId: 'k', items: [], barang: BARANG }), null)
})

test('item yang jenisnya belum dipilih menahan konfirmasi kelompok, baris lain tetap jalan per id', () => {
  const hasil = keputusanOtomatis({ aktif: true, kelompokId: 'k', items: [item('a', { id: 1 }), item('b', { id: null, jenis: null })], barang: BARANG })
  assert.deepEqual(hasil, { ids: [1] })
})

function penyimpananTiruan() {
  const isi = new Map()
  return { isi, getItem: (k) => (isi.has(k) ? isi.get(k) : null), setItem: (k, v) => isi.set(k, v), removeItem: (k) => isi.delete(k) }
}

test('draf dikosongkan dari sessionStorage dan pendengar diberi tahu', () => {
  const simpanan = penyimpananTiruan()
  const draf = buatDrafStore(() => simpanan)
  draf.simpan({ kelompokId: 'k1', items: [{ uid: 'a' }] })
  assert.ok(simpanan.isi.has(KUNCI_DRAF))
  let kabar = 0
  draf.langganan(() => kabar++)
  draf.kosongkan()
  assert.equal(simpanan.isi.has(KUNCI_DRAF), false)
  assert.deepEqual(draf.ambil(), {})
  assert.equal(kabar, 1)
})

test('teks kelompok ikut dikosongkan', () => {
  const simpanan = penyimpananTiruan()
  const teks = buatTeksStore(() => simpanan)
  teks.simpan('k1', 'jual dua indomie')
  assert.equal(teks.ambil('k1'), 'jual dua indomie')
  teks.kosongkan()
  assert.equal(teks.ambil('k1'), null)
  assert.equal(simpanan.isi.has(KUNCI_TEKS), false)
})

test('hapus semua transaksi: draf hanya dibuang setelah server berhasil', async () => {
  const simpanan = penyimpananTiruan()
  const draf = buatDrafStore(() => simpanan)
  const teks = buatTeksStore(() => simpanan)
  draf.simpan({ kelompokId: 'k1', items: [{ uid: 'a' }] })
  await assert.rejects(
    hapusSemuaTransaksi({ api: async () => { throw new Error('Server sedang bermasalah.') }, draf, teks }),
    /Server sedang bermasalah/,
  )
  assert.ok(simpanan.isi.has(KUNCI_DRAF))
  const hasil = await hapusSemuaTransaksi({ api: async () => ({ transaksiDihapus: 4, saldoAwalDicatat: 2 }), draf, teks })
  assert.deepEqual(hasil, { transaksiDihapus: 4, saldoAwalDicatat: 2 })
  assert.equal(simpanan.isi.has(KUNCI_DRAF), false)
})
