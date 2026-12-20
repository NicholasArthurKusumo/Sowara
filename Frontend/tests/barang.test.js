import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

const aturan = await import('../src/lib/transaksiAturan.js')
const barang = await import('../src/lib/barangBaru.js')
const { fotoBarang, SEMUA_FOTO } = await import('../src/lib/fotoBarang.js')
const { buatDrafStore } = await import('../src/lib/drafStore.js')
const { buatPengirim } = await import('../src/lib/kirimDraf.js')
const { KATALOG } = await import('../src/services/katalog.js')

const tanpaBarang = {
  uid: 'u1', barangId: null, barangNama: null, barangMentah: 'mil instan', jumlah: 1, satuan: 'bungkus',
  satuanBawaan: false, jenis: 'terjual', bonus: 0, target: null, perluKonfirmasi: true,
  alasan: 'lebih dari satu barang cocok: indomie goreng, indomie soto',
}
const indomie = { id: 7, nama: 'indomie goreng', satuan: 'bungkus', harga: 3500, hargaBeli: 3000 }

test('item tanpa barang terdaftar tidak pernah dikirim ke antrean', async () => {
  const isi = new Map()
  const draf = buatDrafStore(() => ({ getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v) }))
  draf.simpan({ kelompokId: 'k', teks: 't', waktu: 'w', items: [tanpaBarang] })
  const terkirim = []
  await buatPengirim(draf, async (_, t) => { terkirim.push(...t); return t })('k')
  assert.equal(terkirim.length, 0)
  assert.equal(draf.ambil().k.items.length, 1)
  assert.equal(aturan.bisaDikirim({ ...tanpaBarang, barangId: 7 }), false)
  assert.equal(aturan.badanAntrean(tanpaBarang).barang, null)
  assert.match(aturan.alasanKonfirmasi([tanpaBarang], [indomie]), /Pilih barang/)
})

test('item tanpa barang terdaftar ditampilkan sebagai Tidak Diketahui', () => {
  assert.equal(aturan.namaItem(tanpaBarang), 'Tidak Diketahui')
  assert.equal(aturan.namaItem({ barangNama: 'beras' }), 'beras')
})

test('memilih barang mengisi item dan menghapus alasan ragu', () => {
  const item = { ...tanpaBarang, ...aturan.terapkanBarang(tanpaBarang, indomie) }
  assert.equal(item.barangId, 7)
  assert.equal(item.barangNama, 'indomie goreng')
  assert.equal(item.satuan, 'bungkus')
  assert.equal(aturan.yakinItem(item, [indomie]), true)
  assert.equal(aturan.bisaDikirim(item), true)
  assert.equal(aturan.yakinItem({ ...item, jenis: null }, [indomie]), false)
  assert.equal(aturan.yakinItem({ ...item, jumlah: null }, [indomie]), false)
})

test('satuan bawaan ikut barang baru, satuan yang diucapkan dipertahankan', () => {
  assert.equal(aturan.terapkanBarang({ satuan: null, satuanBawaan: false }, indomie).satuanBawaan, true)
  assert.equal(aturan.terapkanBarang({ satuan: 'kg', satuanBawaan: true }, indomie).satuan, 'bungkus')
  assert.equal(aturan.terapkanBarang({ satuan: 'dus', satuanBawaan: false }, indomie).satuan, 'dus')
})

test('pilihan pengguna menutup catatan cocok sebagian pada baris tersimpan', () => {
  const baris = {
    id: 4, barang_id: 7, barang_nama: 'indomie goreng', barang: 'indomie goreng', jumlah: 1, satuan: null,
    jenis: 'terjual', catatan: "perkiraan terdekat dari 'x': indomie goreng", perlu_perhatian: false, alasan: null,
    kelompokId: 'k', waktu: '2026-12-20T10:00:00.000+07:00',
  }
  const susun = (tanda) => aturan.susunAntrean([baris], {}, [], [indomie], tanda)[0]
  assert.equal(susun().yakin, false)
  assert.equal(susun({ 4: 7 }).yakin, true)
  assert.equal(susun({ 4: 9 }).yakin, false)
})

test('barang baru: hanya katalog yang belum terdaftar', () => {
  const sisa = barang.belumTerdaftar(KATALOG, [{ nama: 'gula pasir' }])
  assert.equal(sisa.length, KATALOG.length - 1)
  assert.equal(sisa.some((k) => k.nama === 'Gula pasir'), false)
})

test('badan barang memakai nama merek sebagai merek_id', () => {
  const katalog = KATALOG.find((k) => k.produkId === 'P-gula-pasir')
  const isian = [
    { merekId: null, harga: 18000.4, hargaBeli: 15000, stok: 1, satuan: 'kg' },
    { merekId: 'M-gulaku', harga: 19000, hargaBeli: 16000, stok: 2.5, satuan: 'kg' },
  ]
  assert.deepEqual(barang.badanBarang(katalog, isian), {
    barang: { nama: 'Gula pasir', satuan: 'kg', harga: 18000, hargaBeli: 15000 },
    merek: [{ merek_id: 'Tanpa Merek', stok: 1 }, { merek_id: 'Gulaku', stok: 2.5 }],
  })
  assert.equal(barang.badanBarang(katalog, []), null)
})

const badan = { barang: { nama: 'Garam', satuan: 'bungkus', harga: 5000, hargaBeli: 4000 }, merek: [{ merek_id: 'Tanpa Merek', stok: 1 }] }

test('barang yang sudah ada dipakai ulang saat dicoba lagi', async () => {
  const panggilan = []
  const api = {
    tambahBarang: async () => { throw Object.assign(new Error('Nama barang sudah ada'), { status: 409 }) },
    daftarBarang: async () => [{ id: 3, nama: 'garam' }],
    ubahBarang: async (id) => { panggilan.push(['ubah', id]); return { id, nama: 'garam' } },
    aturStokMerek: async (id) => panggilan.push(['merek', id]),
  }
  assert.equal((await barang.daftarkanBarang(badan, api)).id, 3)
  assert.deepEqual(panggilan, [['ubah', 3], ['merek', 3]])
})

test('pendaftaran melaporkan hanya barang yang gagal', async () => {
  const hasil = await barang.daftarkanSemua(
    [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    async (x) => { if (x.id === 'b') throw new Error('putus') },
  )
  assert.deepEqual(hasil, { berhasil: ['a', 'c'], gagal: { b: 'putus' } })
})

test('foto barang dipetakan dari nama, dengan cadangan kosong', () => {
  assert.equal(fotoBarang('Gula Pasir').thumb, '/assets/barang/thumb/gula-pasir.webp')
  assert.equal(fotoBarang('indomie goreng').thumb, '/assets/barang/thumb/mie-instan.webp')
  assert.equal(fotoBarang('kapal api').header, '/assets/barang/header/kopi-sachet.webp')
  assert.equal(fotoBarang('barang aneh'), null)
  assert.equal(fotoBarang(null), null)
  for (const k of KATALOG) assert.ok(fotoBarang(k.nama), k.nama)
  for (const slug of SEMUA_FOTO) {
    assert.ok(existsSync(`public/assets/barang/thumb/${slug}.webp`), slug)
    assert.ok(existsSync(`public/assets/barang/header/${slug}.webp`), slug)
  }
})
