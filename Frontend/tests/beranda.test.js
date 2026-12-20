import { test } from 'node:test'
import assert from 'node:assert/strict'

const aturan = await import('../src/lib/transaksiAturan.js')
const { AWAL, kartuMesin, tampilanKartu } = await import('../src/lib/kartuMesin.js')
const { buatDrafStore, KUNCI_DRAF } = await import('../src/lib/drafStore.js')

const hasil = (ubah = {}) => ({
  barangId: 1,
  barangNama: 'gula pasir',
  barangMentah: 'gula',
  jumlah: 2,
  satuan: 'kg',
  satuanBawaan: false,
  jenis: 'terjual',
  bonus: 0,
  target: null,
  catatan: '',
  perluKonfirmasi: false,
  alasan: null,
  ...ubah,
})

const DAFTAR = [{ id: 1, nama: 'gula pasir', satuan: 'kg', harga: 18000, hargaBeli: 15000, stok: 3 }]

test('jenis: terjual keluar, masuk masuk, sisanya belum dipilih', () => {
  assert.equal(aturan.jenisDipilih('terjual'), 'terjual')
  assert.equal(aturan.jenisDipilih('masuk'), 'masuk')
  for (const jenis of ['habis', 'ubah_jumlah', 'penyesuaian', 'batal', null, undefined]) {
    assert.equal(aturan.jenisDipilih(jenis), null)
  }
  assert.equal(aturan.labelJenis('terjual'), 'Barang Keluar')
  assert.equal(aturan.labelJenis('masuk'), 'Barang Masuk')
  assert.equal(aturan.labelJenis(null), 'Tidak Diketahui')
})

test('siapkanItem membuang batal dan mengosongkan jenis yang tidak dipakai', () => {
  const siap = aturan.siapkanItem([hasil({ jenis: 'batal' }), hasil({ jenis: 'habis' }), hasil()])
  assert.deepEqual(siap.map((i) => i.jenis), [null, 'terjual'])
  assert.equal(new Set(siap.map((i) => i.uid)).size, 2)
})

test('Yakin hanya jika barang, jenis, jumlah lengkap dan tidak perlu konfirmasi', () => {
  assert.equal(aturan.yakinItem(hasil()), true)
  for (const ubah of [{ barangId: null }, { jenis: null }, { jumlah: null }, { perluKonfirmasi: true }]) {
    assert.equal(aturan.yakinItem(hasil(ubah)), false, JSON.stringify(ubah))
  }
})

test('badan antrean memakai nama cocok, membuang satuan bawaan, menandai yang ragu', () => {
  assert.deepEqual(aturan.badanAntrean(hasil({ satuanBawaan: true, perluKonfirmasi: true, alasan: "dicocokkan sebagian dengan 'gula pasir'" })), {
    barang: 'gula pasir',
    jumlah: 2,
    satuan: null,
    jenis: 'terjual',
    bonus: 0,
    target: null,
    catatan: "dicocokkan sebagian dengan 'gula pasir'",
  })
  const lain = aturan.badanAntrean(hasil({ barangNama: null, catatan: 'x' }))
  assert.equal(lain.barang, 'gula')
  assert.equal(lain.satuan, 'kg')
  assert.equal(lain.catatan, '')
})

test('hanya item dengan jenis dan barang yang bisa dikirim', () => {
  assert.equal(aturan.bisaDikirim(hasil()), true)
  assert.equal(aturan.bisaDikirim(hasil({ jumlah: null })), true)
  assert.equal(aturan.bisaDikirim(hasil({ jenis: null })), false)
  assert.equal(aturan.bisaDikirim(hasil({ barangId: null })), false)
})

test('nilai uang: terjual plus harga jual, masuk minus harga beli', () => {
  assert.equal(aturan.nilaiItem(hasil(), DAFTAR), 36000)
  assert.equal(aturan.nilaiItem(hasil({ jenis: 'masuk' }), DAFTAR), -30000)
  assert.equal(aturan.nilaiItem(hasil({ jenis: 'masuk' }), [{ ...DAFTAR[0], hargaBeli: null }]), null)
  assert.equal(aturan.nilaiItem(hasil({ satuan: 'karung' }), DAFTAR), null)
  assert.equal(aturan.nilaiItem(hasil({ jenis: null }), DAFTAR), null)
})

test('ringkas uang memisahkan masuk dan keluar serta menandai harga beli kosong', () => {
  assert.equal(aturan.teksUang(aturan.ringkasUang([hasil()], DAFTAR)), '+ Rp 36.000')
  assert.equal(aturan.teksUang(aturan.ringkasUang([hasil({ jenis: 'masuk' }), hasil()], DAFTAR)), '- Rp 30.000 / + Rp 36.000')
  const tanpa = aturan.ringkasUang([hasil({ jenis: 'masuk' })], [{ ...DAFTAR[0], hargaBeli: null }])
  assert.equal(aturan.teksUang(tanpa), 'Harga beli belum diisi')
  assert.equal(aturan.teksUang(aturan.ringkasUang([hasil({ jenis: null })], DAFTAR)), 'Belum bisa dihitung')
})

test('alasan konfirmasi terkunci menyebut yang belum lengkap', () => {
  assert.equal(aturan.alasanKonfirmasi([hasil()]), null)
  assert.match(aturan.alasanKonfirmasi([hasil({ jenis: null })]), /Pilih jenis/)
  assert.match(aturan.alasanKonfirmasi([hasil({ barangId: null })]), /Pilih barang/)
  assert.match(aturan.alasanKonfirmasi([hasil({ jumlah: null })]), /Jumlah/)
  assert.equal(aturan.alasanKonfirmasi([hasil({ alasanServer: 'satuan tidak dikenal' })]), 'satuan tidak dikenal')
  assert.equal(aturan.alasanKonfirmasi([]), 'Belum ada barang untuk dikonfirmasi.')
})

const baris = (ubah = {}) => ({
  id: 10,
  barang: 'gula pasir',
  barang_id: 1,
  barang_nama: 'gula pasir',
  jumlah: 2,
  satuan: 'kg',
  jenis: 'terjual',
  catatan: '',
  perlu_perhatian: false,
  alasan: null,
  waktu: '2026-12-20T10:00:00.000+07:00',
  kelompokId: 'a',
  ...ubah,
})

test('antrean digabung per kelompok dengan draf, terbaru di atas, bernomor dari server', () => {
  const draf = {
    a: { kelompokId: 'a', waktu: '2026-12-20T10:00:00.000+07:00', items: [{ ...hasil({ jenis: null }), uid: 'u1' }] },
    c: { kelompokId: 'c', waktu: '2026-12-20T12:00:00.000+07:00', items: [{ ...hasil(), uid: 'u2' }] },
  }
  const grup = aturan.susunAntrean(
    [baris(), baris({ id: 11, kelompokId: 'b', waktu: '2026-12-20T11:00:00.000+07:00', catatan: 'dicocokkan sebagian' }), baris({ id: 12, kelompokId: null, jenis: 'masuk' })],
    draf,
    [{ nomor: 2, kelompokId: 'a', ids: [10] }, { nomor: 3, kelompokId: 'b', ids: [11] }],
    DAFTAR,
  )
  assert.deepEqual(grup.map((g) => [g.kunci, g.nomor, g.jumlahItem, g.yakin, g.jenis.join('+')]), [
    ['c', null, 1, false, 'tidak_diketahui'],
    ['b', 3, 1, false, 'terjual'],
    ['a', 2, 2, false, 'tidak_diketahui'],
    ['id-12', null, 1, true, 'masuk'],
  ])
  assert.equal(grup[3].alasan, null)
  assert.match(grup[2].alasan, /Pilih jenis/)
  assert.deepEqual(grup[3].ids, [12])
})

test('mesin kartu: olah, hasil, ganti ucapan, tutup, gagal', () => {
  let s = kartuMesin(AWAL, { tipe: 'olah' })
  assert.equal(tampilanKartu(s), 'mengolah')
  s = kartuMesin(s, { tipe: 'hasil', hasil: { kelompokId: 'a' } })
  assert.equal(tampilanKartu(s), 'hasil')
  s = kartuMesin(s, { tipe: 'olah' })
  assert.equal(kartuMesin(s, { tipe: 'gagal' }).hasil.kelompokId, 'a')
  s = kartuMesin(s, { tipe: 'hasil', hasil: { kelompokId: 'b' } })
  assert.equal(s.hasil.kelompokId, 'b')
  assert.equal(tampilanKartu(kartuMesin(s, { tipe: 'tutup' })), 'ringkasan')
})

test('mesin kartu: ubah hanya berlaku untuk kelompok yang sedang tampil', () => {
  const s = kartuMesin(AWAL, { tipe: 'hasil', hasil: { kelompokId: 'a', terkonfirmasi: false } })
  assert.equal(kartuMesin(s, { tipe: 'ubah', kelompokId: 'b', ubah: () => ({}) }), s)
  const baru = kartuMesin(s, { tipe: 'ubah', kelompokId: 'a', ubah: (h) => ({ ...h, terkonfirmasi: true }) })
  assert.equal(baru.hasil.terkonfirmasi, true)
})

test('draf disimpan per kelompok dan kelompok kosong dibuang', () => {
  const memori = new Map()
  const simpanan = { getItem: (k) => memori.get(k) ?? null, setItem: (k, v) => memori.set(k, v) }
  const draf = buatDrafStore(() => simpanan)
  assert.equal(KUNCI_DRAF, 'sowara.v1.draf')
  draf.simpan({ kelompokId: 'a', items: [{ uid: '1' }, { uid: '2' }] })
  assert.equal(buatDrafStore(() => simpanan).ambil().a.items.length, 2)
  draf.buangItem('a', ['1'])
  assert.deepEqual(draf.ambil().a.items.map((i) => i.uid), ['2'])
  draf.buangItem('a', ['2'])
  assert.deepEqual(draf.ambil(), {})
  memori.set(KUNCI_DRAF, '{rusak')
  assert.deepEqual(draf.ambil(), {})
})

const { buatPengirim } = await import('../src/lib/kirimDraf.js')

const buatDraf = () => {
  const memori = new Map()
  const simpanan = { getItem: (k) => memori.get(k) ?? null, setItem: (k, v) => memori.set(k, v) }
  return buatDrafStore(() => simpanan)
}

test('kirim draf: hanya yang lengkap, sekali walau dipanggil bersamaan', async () => {
  const draf = buatDraf()
  draf.simpan({ kelompokId: 'a', items: [{ ...hasil(), uid: '1' }, { ...hasil({ jenis: null }), uid: '2' }] })
  const panggilan = []
  const kirim = buatPengirim(draf, async (id, badan) => {
    panggilan.push([id, badan.length])
    return badan.map((_, i) => ({ id: 100 + i }))
  })
  const [satu, dua] = await Promise.all([kirim('a'), kirim('a')])
  assert.deepEqual(panggilan, [['a', 1]])
  assert.deepEqual(satu, [{ uid: '1', baris: { id: 100 } }])
  assert.equal(dua, satu)
  assert.deepEqual(draf.ambil().a.items.map((i) => i.uid), ['2'])
  assert.deepEqual(await kirim('a'), [])
  assert.equal(panggilan.length, 1)
})

test('kirim draf: gagal tidak membuang apa pun', async () => {
  const draf = buatDraf()
  draf.simpan({ kelompokId: 'a', items: [{ ...hasil(), uid: '1' }] })
  const kirim = buatPengirim(draf, async () => {
    throw new Error('putus')
  })
  await assert.rejects(kirim('a'), /putus/)
  assert.equal(draf.ambil().a.items.length, 1)
})
