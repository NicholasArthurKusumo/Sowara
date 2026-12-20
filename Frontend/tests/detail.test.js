import { test } from 'node:test'
import assert from 'node:assert/strict'

const aturan = await import('../src/lib/transaksiAturan.js')
const { buatPenunda } = await import('../src/lib/penunda.js')
const { buatTeksStore } = await import('../src/lib/drafStore.js')
const { infoKatalog } = await import('../src/lib/infoKatalog.js')

const hasil = (ubah = {}) => ({
  uid: 'u1',
  barangId: 1,
  barangNama: 'telur',
  barangMentah: 'telur',
  jumlah: 2,
  satuan: 'butir',
  satuanBawaan: false,
  jenis: 'terjual',
  bonus: 0,
  target: null,
  perluKonfirmasi: false,
  alasan: null,
  ...ubah,
})

const DAFTAR = [{ id: 1, nama: 'telur', satuan: 'butir', harga: 2500, hargaBeli: 1750, stok: 0 }]
const TANPA_JENIS = 'jenis transaksi tidak dikenali; kata aksi tidak disebut'

test('alasan jenis hilang setelah jenis dipilih dan lencana jadi Yakin', () => {
  const belum = hasil({ jenis: null, perluKonfirmasi: true, alasan: TANPA_JENIS })
  assert.equal(aturan.alasanItem(belum, DAFTAR).length, 2)
  const sudah = { ...belum, jenis: 'masuk' }
  assert.deepEqual(aturan.alasanItem(sudah, DAFTAR), [])
  assert.equal(aturan.yakinItem(sudah, DAFTAR), true)
  assert.equal(aturan.badanAntrean(sudah).catatan, '')
})

test('alasan lain tetap ada setelah jenis dipilih', () => {
  const item = hasil({ perluKonfirmasi: true, alasan: `dicocokkan sebagian dengan 'telur'; ${TANPA_JENIS}` })
  assert.deepEqual(aturan.alasanItem(item, DAFTAR), ["dicocokkan sebagian dengan 'telur'"])
  assert.equal(aturan.yakinItem(item, DAFTAR), false)
  assert.equal(aturan.badanAntrean(item).catatan, "dicocokkan sebagian dengan 'telur'")
})

test('alasan jumlah hilang setelah jumlah diisi', () => {
  const item = hasil({ perluKonfirmasi: true, alasan: 'jumlah tidak disebut' })
  assert.deepEqual(aturan.alasanItem(item, DAFTAR), [])
  assert.deepEqual(aturan.alasanItem({ ...item, jumlah: null }, DAFTAR), ['jumlah tidak disebut'])
})

test('perlu konfirmasi tanpa alasan tetap Ragu', () => {
  assert.equal(aturan.yakinItem(hasil({ perluKonfirmasi: true }), DAFTAR), false)
})

test('baris server membawa catatan sebagai alasan', () => {
  const item = aturan.dariBaris({
    id: 9, barang_id: 1, barang_nama: 'telur', barang: 'telur', jumlah: 2, satuan: null,
    jenis: 'terjual', catatan: TANPA_JENIS, perlu_perhatian: false, alasan: null,
  })
  assert.deepEqual(aturan.alasanItem(item, DAFTAR), [])
  assert.equal(aturan.yakinItem(item, DAFTAR), true)
})

test('satuan beda: draf selalu, baris server hanya bila server menolak satuannya', () => {
  assert.equal(aturan.satuanBeda(hasil({ satuan: 'kg' }), DAFTAR), 'butir')
  assert.equal(aturan.satuanBeda(hasil({ satuan: 'Butir' }), DAFTAR), null)
  assert.equal(aturan.satuanBeda(hasil({ satuan: 'kg', satuanBawaan: true }), DAFTAR), null)
  assert.equal(aturan.satuanBeda(hasil({ id: 4, satuan: 'dus' }), DAFTAR), null)
  const ditolak = hasil({ id: 4, satuan: 'kg', alasanServer: 'satuan tidak dikenal' })
  assert.equal(aturan.satuanBeda(ditolak, DAFTAR), 'butir')
  assert.deepEqual(aturan.alasanItem(ditolak, DAFTAR), [])
  assert.equal(aturan.yakinItem(ditolak, DAFTAR), false)
})

test('satuan beda ditulis jelas dan menahan konfirmasi', () => {
  const item = hasil({ satuan: 'kg' })
  assert.equal(aturan.teksUang(aturan.ringkasUang([item], DAFTAR)), 'Satuan beda: ubah ke butir')
  assert.match(aturan.alasanKonfirmasi([item], DAFTAR), /satuan/i)
  assert.equal(aturan.alasanKonfirmasi([hasil()], DAFTAR), null)
})

test('total pembelian dan penjualan dihitung per sisi, tanpa harga beli dikecualikan', () => {
  const items = [hasil(), hasil({ jenis: 'masuk', jumlah: 4 })]
  assert.deepEqual(aturan.ringkasUang(items, DAFTAR), { masuk: 7000, keluar: 5000, tanpaHargaBeli: false })
  const tanpa = aturan.ringkasUang(items, [{ ...DAFTAR[0], hargaBeli: null }])
  assert.equal(tanpa.masuk, null)
  assert.equal(tanpa.keluar, 5000)
  assert.equal(tanpa.tanpaHargaBeli, true)
})

test('item tersimpan memakai total dari server', () => {
  const item = aturan.dariTersimpan({
    id: 3, barang_id: 1, barang_nama: 'telur', jumlah: 2, satuan: 'butir', jenis: 'masuk', total: 3200,
  })
  assert.equal(aturan.nilaiItem(item, DAFTAR), -3200)
  assert.equal(item.terkunci, true)
})

test('stepper: langkah desimal untuk kg, tidak pernah nol', () => {
  assert.equal(aturan.langkahJumlah({ jumlah: 0.25 }, 'kg'), 0.25)
  assert.equal(aturan.langkahJumlah({ jumlah: 2 }, 'butir'), 1)
  assert.equal(aturan.geserJumlah(0.25, 'kg', 1), 0.5)
  assert.equal(aturan.geserJumlah(0.25, 'kg', -1), 0.25)
  assert.equal(aturan.geserJumlah(1, 'butir', -1), 1)
  assert.equal(aturan.geserJumlah(null, 'butir', 1), 1)
  assert.equal(aturan.geserJumlah(1.5, 'butir', -1), 0.5)
})

test('penunda menggabungkan perubahan beruntun jadi satu kiriman', async () => {
  const terkirim = []
  const penunda = buatPenunda(async (kunci, bagian) => terkirim.push([kunci, bagian]), 10_000)
  penunda.jadwal(5, { jumlah: 2 })
  penunda.jadwal(5, { jumlah: 3 })
  penunda.jadwal(5, { satuan: 'butir' })
  await penunda.tuntaskan()
  assert.deepEqual(terkirim, [[5, { jumlah: 3, satuan: 'butir' }]])
})

test('penunda bisa membatalkan dan melaporkan kegagalan', async () => {
  let panggilan = 0
  const penunda = buatPenunda(async () => {
    panggilan += 1
    throw new Error('putus')
  }, 10_000)
  penunda.jadwal(1, { jumlah: 2 })
  penunda.batal(1)
  await penunda.tuntaskan()
  assert.equal(panggilan, 0)
  penunda.jadwal(2, { jumlah: 2 })
  await assert.rejects(penunda.tuntaskan(), /putus/)
})

test('teks ucapan disimpan per kelompok', () => {
  const isi = new Map()
  const store = buatTeksStore(() => ({ getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v) }))
  store.simpan('k1', 'telur dua laku')
  assert.equal(store.ambil('k1'), 'telur dua laku')
  assert.equal(store.ambil('k2'), null)
})

test('foto dan kategori dicari dari katalog lewat nama', () => {
  assert.equal(infoKatalog('gula pasir').foto, '/assets/items/gula%20pasir.jpg')
  assert.deepEqual(infoKatalog('Gula Pasir').kategori, ['Bumbu Dapur'])
  assert.deepEqual(infoKatalog('barang aneh'), { foto: null, kategori: [] })
  assert.deepEqual(infoKatalog(null), { foto: null, kategori: [] })
})
