import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const memori = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (memori.has(k) ? memori.get(k) : null),
    setItem: (k, v) => memori.set(k, String(v)),
    removeItem: (k) => memori.delete(k),
    clear: () => memori.clear(),
    key: (i) => [...memori.keys()][i] ?? null,
    get length() {
      return memori.size
    },
  },
  addEventListener() {},
  removeEventListener() {},
}

const { KATALOG, KATEGORI } = await import('../src/services/katalog.js')
const { DESKRIPSI } = await import('../src/services/deskripsi.js')
const stores = await import('../src/store/index.js')
const { simpanIsianBarang, bacaIsianBarang, hargaUntuk, saringKatalog } = await import('../src/services/daftarBarang.js')
const { simpanStokMerek } = await import('../src/services/barang.js')
const { konfirmasi } = await import('../src/services/antrean.js')
const { muatContoh } = await import('../src/store/dataContoh.js')
const { ubahNamaAkun, daftar, daftarGoogle, masuk, keluar, simpanWarung, tujuanSetelahMasuk } = await import('../src/services/auth.js')
const { alasanMasuk, alasanDaftar, alasanWarung, alasanDetail, alasanSelesai } = await import('../src/lib/kunci.js')
const { migrasiData } = await import('../src/store/migrasi.js')
const { uraiAngka, namaKategori } = await import('../src/lib/format.js')

beforeEach(() => memori.clear())

const ANGGOTA = {
  'Makanan Instan': 4,
  Camilan: 4,
  Minuman: 8,
  'Minuman Instan': 4,
  'Air Mineral': 2,
  'Bahan Makanan Mentah': 5,
  'Bumbu Dapur': 8,
  Saus: 3,
  Telur: 3,
  'Kebersihan Tubuh': 5,
  Obat: 8,
  Rokok: 1,
  'Keperluan Bayi': 4,
  Kebersihan: 5,
  'Pembersih Pakaian': 2,
  'Pembersih Rumah': 3,
  'Keperluan Dapur': 2,
  'Perabot Rumah Tangga': 6,
  Keripik: 2,
  'Minuman Botolan': 2,
}

test('20 kategori berurutan dan setiap item punya kategori yang valid', () => {
  assert.deepEqual(Object.values(KATEGORI), Object.keys(ANGGOTA))
  assert.equal(KATALOG.length, 56)
  for (const k of KATALOG) {
    assert.ok(Array.isArray(k.kategori) && k.kategori.length >= 1, `${k.nama} tanpa kategori`)
    for (const slug of k.kategori) assert.ok(slug in KATEGORI, `${k.nama}: slug ${slug} tidak dikenal`)
  }
})

test('jumlah anggota tiap kategori sesuai daftar', () => {
  for (const [slug, label] of Object.entries(KATEGORI)) {
    const jumlah = KATALOG.filter((k) => k.kategori.includes(slug)).length
    assert.equal(jumlah, ANGGOTA[label], label)
    assert.equal(namaKategori(slug), label)
  }
})

test('semua 56 item punya foto di disk dan deskripsi', () => {
  for (const k of KATALOG) {
    const berkas = new URL(`../public${decodeURI(k.foto)}`, import.meta.url)
    assert.ok(fs.existsSync(berkas) && fs.statSync(berkas).size > 0, `foto ${k.nama} hilang: ${k.foto}`)
    assert.ok(typeof DESKRIPSI[k.produkId] === 'string' && DESKRIPSI[k.produkId].length > 20, `deskripsi ${k.nama} kosong`)
  }
})

test('pencarian dan filter kategori', () => {
  assert.equal(saringKatalog('', 'telur').length, 3)
  assert.ok(saringKatalog('teh botol').some((k) => k.produkId === 'P-teh-botol'))
  assert.ok(saringKatalog('rokok').length >= 1)
  assert.equal(saringKatalog('', 'minuman-botolan').length, 2)
  assert.ok(saringKatalog('keperluan bayi').some((k) => k.produkId === 'P-popok-bayi'))
})

const BARIS = [
  { merekId: null, hargaBeli: 12000, satuan: 'kg', satuanLain: 'karung', isiPerDus: 25, harga: 15000, stok: 5 },
  { merekId: 'M-gulaku', hargaBeli: 13000, satuan: 'kg', satuanLain: '', isiPerDus: null, harga: 17000, stok: 8 },
  { merekId: 'M-rose-brand', hargaBeli: 12500, satuan: 'kg', satuanLain: '', isiPerDus: null, harga: 16000, stok: 2.5 },
]

test('simpanIsianBarang: stok jumlah semua baris, satuan dan harga dari Tanpa Merek, tanpa merekId di barang', () => {
  simpanIsianBarang('P-gula-pasir', BARIS)
  const barang = stores.barangStore.ambil().find((b) => b.id === 'P-gula-pasir')
  assert.equal(barang.stok, 15.5)
  assert.equal(barang.harga, 15000)
  assert.equal(barang.satuan, 'kg')
  assert.ok(!('merekId' in barang))
  const merek = stores.stokMerekStore.ambil().filter((r) => r.barangId === 'P-gula-pasir')
  assert.deepEqual(merek.map((r) => [r.merekId, r.stok, r.harga, r.hargaBeli]), [
    ['M-gulaku', 8, 17000, 13000],
    ['M-rose-brand', 2.5, 16000, 12500],
  ])
})

test('simpanIsianBarang tanpa baris Tanpa Merek memakai baris pertama', () => {
  simpanIsianBarang('P-gula-pasir', BARIS.slice(1))
  const barang = stores.barangStore.ambil()[0]
  assert.equal(barang.harga, 17000)
  assert.equal(barang.stok, 10.5)
  assert.equal(bacaIsianBarang('P-gula-pasir').some((r) => r.merekId === null), false)
})

test('menyimpan lagi mengganti baris lama dan bacaIsianBarang mengembalikannya', () => {
  simpanIsianBarang('P-gula-pasir', BARIS)
  simpanIsianBarang('P-gula-pasir', [BARIS[0], BARIS[1]])
  assert.equal(stores.barangStore.ambil().length, 1)
  assert.equal(stores.stokMerekStore.ambil().length, 1)
  const baca = bacaIsianBarang('P-gula-pasir')
  assert.deepEqual(baca.map((r) => [r.merekId, r.stok, r.harga, r.hargaBeli]), [
    [null, 5, 15000, 12000],
    ['M-gulaku', 8, 17000, 13000],
  ])
  assert.equal(baca[0].satuanLain, 'karung')
  assert.equal(baca[0].isiPerDus, 25)
})

test('data tersimpan tidak memicu migrasi yang menghapus data warung', () => {
  simpanIsianBarang('P-gula-pasir', BARIS)
  migrasiData()
  assert.equal(stores.barangStore.ambil().length, 1)
  assert.equal(stores.stokMerekStore.ambil().length, 2)
})

test('simpanStokMerek mempertahankan harga merek', () => {
  simpanIsianBarang('P-gula-pasir', BARIS)
  simpanStokMerek('P-gula-pasir', [
    { merekId: 'M-gulaku', stok: 3 },
    { merekId: 'M-rose-brand', stok: 1 },
  ])
  const merek = stores.stokMerekStore.ambil().filter((r) => r.barangId === 'P-gula-pasir')
  assert.deepEqual(merek.map((r) => [r.merekId, r.stok, r.harga, r.hargaBeli]), [
    ['M-gulaku', 3, 17000, 13000],
    ['M-rose-brand', 1, 16000, 12500],
  ])
})

function jual(id, merekId) {
  stores.antreanStore.atur([
    {
      id,
      jenis: 'terjual',
      barangId: 'P-gula-pasir',
      produkId: 'P-gula-pasir',
      jumlah: 1,
      satuan: 'kg',
      merekId,
      merekNama: merekId,
      tipe: 'pasti',
      ragu: false,
      dibuat: Date.now(),
    },
  ])
  assert.ok(konfirmasi(id))
  return stores.penjualanStore.ambil().at(-1)
}

test('penjualan bermerek memakai harga merek, lainnya harga barang', () => {
  simpanIsianBarang('P-gula-pasir', BARIS)
  assert.equal(jual('c1', 'M-gulaku').hargaSatuan, 17000)
  assert.equal(jual('c2', null).hargaSatuan, 15000)
  stores.stokMerekStore.ubah((d) => d.map((r) => ({ ...r, harga: undefined })))
  assert.equal(jual('c3', 'M-gulaku').hargaSatuan, 15000)
  assert.equal(hargaUntuk({ id: 'P-gula-pasir', harga: 15000 }, 'M-tidak-ada'), 15000)
})

test('muatContoh selalu masuk sebagai akun contoh dan menjaga akun lain', async () => {
  const lain = { id: 'akun-lain', nama: 'Lain', email: 'lain@a.id', sandiHash: 'x', garam: 'y' }
  stores.akunStore.atur([lain])
  await muatContoh()
  assert.equal(stores.sesiStore.ambil().akunId, 'akun-contoh')
  assert.deepEqual(stores.akunStore.ambil().map((a) => a.id).sort(), ['akun-contoh', 'akun-lain'])
  stores.sesiStore.atur(null)
  await muatContoh()
  assert.equal(stores.sesiStore.ambil().akunId, 'akun-contoh')
  assert.equal(stores.akunStore.ambil().length, 2)
})

test('ubahNamaAkun mengganti nama akun yang sedang masuk', async () => {
  const hasil = await daftar({ nama: 'x', email: 'a@b.id', sandi: 'rahasia123' })
  assert.ok(hasil.akun)
  assert.equal(ubahNamaAkun('  Warung Baru  '), 'Warung Baru')
  assert.equal(stores.akunStore.ambil()[0].nama, 'Warung Baru')
  assert.equal(ubahNamaAkun('   '), null)
  stores.sesiStore.atur(null)
  assert.equal(ubahNamaAkun('Nama'), null)
})

test('angka desimal memakai koma dan menolak yang tidak valid', () => {
  assert.equal(uraiAngka('2,5'), 2.5)
  assert.ok(Number.isNaN(uraiAngka('')))
  assert.ok(Number.isNaN(uraiAngka('-1')))
})

test('tujuan setelah masuk mengikuti data warung dan barang', () => {
  const semua = { nama: 'W', lokasi: 'L', onboardingSelesai: false }
  assert.equal(tujuanSetelahMasuk({ ...semua, onboardingSelesai: true }, []), '/beranda')
  assert.equal(tujuanSetelahMasuk({ nama: '', lokasi: '', onboardingSelesai: false }, []), '/onboarding/warung')
  assert.equal(tujuanSetelahMasuk({ nama: 'W', lokasi: '', onboardingSelesai: false }, [{ id: 'x' }]), '/onboarding/warung')
  assert.equal(tujuanSetelahMasuk(semua, []), '/onboarding/barang')
  assert.equal(tujuanSetelahMasuk(semua, [{ id: 'P-teh' }]), '/beranda')
})

test('masuk dengan data warung dan barang tersimpan mendarat di beranda', async () => {
  await daftar({ nama: 'x', email: 'lama@warung.id', sandi: 'rahasia123' })
  simpanWarung({ nama: 'Warung Lama', lokasi: 'Jl. Mawar 1' })
  simpanIsianBarang('P-teh', [{ merekId: null, hargaBeli: 1, harga: 2, stok: 3, satuan: 'pak' }])
  keluar()
  const hasil = await masuk({ email: 'LAMA@warung.id', sandi: 'rahasia123' })
  assert.equal(hasil.tujuan, '/beranda')
  assert.equal(stores.warungStore.ambil().onboardingSelesai, true)
})

test('masuk tanpa barang diarahkan ke langkah onboarding yang benar', async () => {
  await daftar({ nama: 'x', email: 'baru@warung.id', sandi: 'rahasia123' })
  keluar()
  assert.equal((await masuk({ email: 'baru@warung.id', sandi: 'rahasia123' })).tujuan, '/onboarding/warung')
  simpanWarung({ nama: 'Warung', lokasi: 'Jl. Melati' })
  keluar()
  const hasil = await masuk({ email: 'baru@warung.id', sandi: 'rahasia123' })
  assert.equal(hasil.tujuan, '/onboarding/barang')
  assert.equal(stores.warungStore.ambil().onboardingSelesai, false)
  const salah = await masuk({ email: 'baru@warung.id', sandi: 'salah' })
  assert.ok(salah.galat)
  assert.equal(salah.tujuan, undefined)
})

test('alasan tombol terkunci menyebut isian yang kurang', () => {
  assert.equal(alasanMasuk({ email: '', sandi: '' }), 'Isi email dan kata sandi dulu.')
  assert.equal(alasanMasuk({ email: 'a@b.id', sandi: '' }), 'Isi kata sandi dulu.')
  assert.equal(alasanMasuk({ email: 'a@b.id', sandi: 'x' }), null)
  assert.equal(alasanDaftar({ email: 'a@b.id', sandi: '1234567' }), 'Isi kata sandi minimal 8 karakter dulu.')
  assert.equal(alasanDaftar({ email: 'abc', sandi: '12345678' }), 'Isi email yang formatnya benar dulu.')
  assert.equal(alasanDaftar({ email: '', sandi: '' }), 'Isi email dan kata sandi (min. 8 karakter).')
  assert.equal(alasanDaftar({ email: 'a@b.id', sandi: '12345678' }), null)
  assert.equal(alasanWarung({ nama: ' ', lokasi: 'x' }), 'Isi nama toko dulu.')
  assert.equal(alasanWarung({ nama: 'a', lokasi: '' }), 'Isi alamat toko dulu.')
  assert.equal(alasanWarung({ nama: 'a', lokasi: 'b' }), null)
  assert.equal(alasanSelesai(0), 'Pilih minimal satu barang dulu.')
  assert.equal(alasanSelesai(2), null)
})

test('alasan detail barang: merek, isian angka, dan satuan', () => {
  const umum = { satuan: 'pak', satuanLain: '', isiPerDus: '' }
  assert.equal(alasanDetail({ baris: {}, umum, lain: false }), 'Tambahkan Tanpa Merek atau satu merek dulu.')
  const kosong = { tanpa: { hargaBeli: '', harga: '', stok: '' } }
  assert.equal(alasanDetail({ baris: kosong, umum, lain: false }), 'Isi harga beli, harga jual, dan stok dulu.')
  assert.equal(alasanDetail({ baris: { tanpa: { hargaBeli: '1', harga: '', stok: '2' } }, umum: { ...umum, satuan: ' ' }, lain: false }), 'Isi harga jual dan satuan barang dulu.')
  assert.equal(alasanDetail({ baris: { tanpa: { hargaBeli: '1', harga: '2', stok: '3' } }, umum, lain: false }), null)
  assert.equal(alasanDetail({ baris: { tanpa: { hargaBeli: '1', harga: '2', stok: '3' } }, umum: { ...umum, isiPerDus: '0' }, lain: true }), 'Isi jumlah per satuan yang benar dulu.')
})

test('daftar setelah sisa data contoh mulai dari data kosong dan ke langkah warung', async () => {
  await muatContoh()
  keluar()
  assert.ok(stores.barangStore.ambil().length > 0)
  const hasil = await daftar({ nama: 'x', email: 'segar@warung.id', sandi: 'rahasia123' })
  assert.ok(hasil.akun)
  assert.deepEqual(stores.warungStore.ambil(), { nama: '', lokasi: '', onboardingSelesai: false })
  for (const s of [stores.barangStore, stores.antreanStore, stores.penjualanStore, stores.stokMerekStore]) assert.equal(s.ambil().length, 0)
  assert.equal(tujuanSetelahMasuk(stores.warungStore.ambil(), stores.barangStore.ambil()), '/onboarding/warung')
})

test('daftar dengan email yang sudah ada tidak menghapus data warung dan melanjutkan onboarding', async () => {
  await daftar({ nama: 'x', email: 'ada@warung.id', sandi: 'rahasia123' })
  simpanWarung({ nama: 'Warung', lokasi: 'Jl. A' })
  simpanIsianBarang('P-teh', [{ merekId: null, hargaBeli: 1, harga: 2, stok: 3, satuan: 'pak' }])
  keluar()
  const ulang = await daftar({ nama: 'x', email: 'ada@warung.id', sandi: 'rahasia123' })
  assert.equal(ulang.galat, undefined)
  assert.equal(ulang.lanjut, true)
  assert.equal(stores.barangStore.ambil().length, 1)
  assert.equal(stores.warungStore.ambil().nama, 'Warung')
})

test('masuk menolak email tidak dikenal tanpa membuat sesi', async () => {
  await daftar({ nama: 'x', email: 'ada@warung.id', sandi: 'rahasia123' })
  keluar()
  const hasil = await masuk({ email: 'tidak@ada.id', sandi: 'rahasia123' })
  assert.ok(hasil.galat)
  assert.equal(hasil.tujuan, undefined)
  assert.equal(stores.sesiStore.ambil(), null)
})

test('masuk menolak kata sandi salah tanpa membuat sesi', async () => {
  await daftar({ nama: 'x', email: 'ada@warung.id', sandi: 'rahasia123' })
  keluar()
  const hasil = await masuk({ email: 'ada@warung.id', sandi: 'salahsekali' })
  assert.ok(hasil.galat)
  assert.equal(stores.sesiStore.ambil(), null)
})

test('masuk dengan akun valid membuat sesi dan memberi tujuan', async () => {
  const { akun } = await daftar({ nama: 'x', email: 'ada@warung.id', sandi: 'rahasia123' })
  keluar()
  const hasil = await masuk({ email: ' ADA@warung.id ', sandi: 'rahasia123' })
  assert.equal(hasil.galat, undefined)
  assert.equal(hasil.tujuan, '/onboarding/warung')
  assert.equal(stores.sesiStore.ambil().akunId, akun.id)
})

test('animasi terdaftar hanya untuk transisi nyata dari belum ke sudah terdaftar', async () => {
  const { barisBaru, persegiAwal, hitungTerbang, dalamLayar, terlihat } = await import('../src/lib/terbang.js')
  assert.deepEqual(barisBaru(new Set(), new Set(['P-teh'])), ['P-teh'])
  assert.deepEqual(barisBaru(new Set(['P-teh']), new Set(['P-teh'])), [])
  assert.deepEqual(barisBaru(new Set(['P-teh']), new Set(['P-teh', 'P-beras'])), ['P-beras'])
  assert.deepEqual(barisBaru(new Set(['P-teh']), new Set()), [])
  const kepala = { left: 0, top: 0, width: 1000, height: 300 }
  assert.deepEqual(persegiAwal(kepala), { left: 350, top: 0, width: 300, height: 300 })
  const arah = hitungTerbang(persegiAwal(kepala), { left: 1100, top: 500, width: 75, height: 75 })
  assert.equal(arah.skala, 0.25)
  assert.equal(arah.x, 1137.5 - 500)
  assert.equal(arah.y, 537.5 - 150)
  assert.equal(dalamLayar({ left: 10, top: 10, width: 50, height: 50, right: 60, bottom: 60 }, 100, 100), true)
  assert.equal(dalamLayar({ left: 10, top: 80, width: 50, height: 50, right: 60, bottom: 130 }, 100, 100), false)
  assert.equal(terlihat({ left: 0, top: -400, width: 100, height: 300 }, 100, 100), false)
  assert.equal(terlihat({ left: 0, top: 0, width: 100, height: 300 }, 100, 100), true)
})

test('menambah item yang sama dua kali tidak membuat baris kedua', () => {
  const isian = [{ merekId: null, hargaBeli: 1, harga: 2, stok: 3, satuan: 'pak' }]
  simpanIsianBarang('P-teh', isian)
  simpanIsianBarang('P-teh', isian)
  assert.equal(stores.barangStore.ambil().length, 1)
  assert.equal('merekId' in stores.barangStore.ambil()[0], false)
})

const { tujuanKembali, TUJUAN_KEMBALI } = await import('../src/lib/kembali.js')

test('tujuan tombol kembali sesuai urutan halaman', () => {
  assert.equal(tujuanKembali('/coba'), '/')
  assert.equal(tujuanKembali('/masuk'), '/coba')
  assert.equal(tujuanKembali('/daftar'), '/coba')
  assert.equal(tujuanKembali('/onboarding/warung'), '/daftar')
  assert.equal(tujuanKembali('/onboarding/barang'), '/onboarding/warung')
  assert.equal(Object.keys(TUJUAN_KEMBALI).length, 5)
})

test('kembali dari tahap 2 lalu daftar lagi dengan akun yang sama melanjutkan tanpa menghapus data', async () => {
  const awal = await daftar({ nama: 'uji', email: 'lanjut@contoh.com', sandi: 'sandi12345' })
  assert.ok(awal.akun)
  simpanWarung({ nama: 'Warung A', lokasi: 'Jl. A' })
  const produk = KATALOG[0].produkId
  simpanIsianBarang(produk, [{ merekId: null, hargaBeli: 1000, harga: 1500, stok: 3, satuan: 'pcs', satuanLain: '', isiPerDus: null }])
  const jumlah = stores.barangStore.ambil().length
  keluar()
  assert.equal(stores.sesiStore.ambil(), null)
  assert.equal(stores.akunStore.ambil().length, 1)
  assert.equal(stores.warungStore.ambil().nama, 'Warung A')
  const salah = await daftar({ nama: 'uji', email: 'lanjut@contoh.com', sandi: 'salah-salah' })
  assert.ok(salah.galat)
  assert.equal(stores.sesiStore.ambil(), null)
  const lagi = await daftar({ nama: 'uji', email: 'Lanjut@Contoh.com', sandi: 'sandi12345' })
  assert.equal(lagi.lanjut, true)
  assert.equal(lagi.tujuan, '/onboarding/barang')
  assert.equal(stores.sesiStore.ambil().akunId, awal.akun.id)
  assert.equal(stores.barangStore.ambil().length, jumlah)
  assert.equal(stores.warungStore.ambil().lokasi, 'Jl. A')
  assert.equal(stores.akunStore.ambil().length, 1)
})

test('daftar dengan email yang sudah selesai onboarding tetap ditolak', async () => {
  await daftar({ nama: 'uji', email: 'selesai@contoh.com', sandi: 'sandi12345' })
  simpanWarung({ nama: 'W', lokasi: 'L', onboardingSelesai: true })
  keluar()
  const hasil = await daftar({ nama: 'uji', email: 'selesai@contoh.com', sandi: 'sandi12345' })
  assert.ok(hasil.galat)
  assert.equal(stores.sesiStore.ambil(), null)
})

test('Google di daftar tanpa akun mulai kosong dan lanjut ke langkah warung', async () => {
  await muatContoh()
  keluar()
  assert.ok(stores.barangStore.ambil().length > 0)
  const hasil = await daftarGoogle()
  assert.equal(hasil.galat, undefined)
  assert.ok(hasil.akun)
  assert.equal(hasil.lanjut, undefined)
  assert.deepEqual(stores.warungStore.ambil(), { nama: '', lokasi: '', onboardingSelesai: false })
  for (const s of [stores.barangStore, stores.antreanStore, stores.penjualanStore, stores.stokMerekStore]) assert.equal(s.ambil().length, 0)
  assert.equal(stores.sesiStore.ambil().akunId, hasil.akun.id)
  assert.equal(tujuanSetelahMasuk(stores.warungStore.ambil(), stores.barangStore.ambil()), '/onboarding/warung')
})

test('Google di daftar dengan akun yang sudah selesai onboarding ditolak dan data tetap', async () => {
  await daftarGoogle()
  simpanWarung({ nama: 'W', lokasi: 'L', onboardingSelesai: true })
  simpanIsianBarang('P-teh', [{ merekId: null, hargaBeli: 1, harga: 2, stok: 3, satuan: 'pak' }])
  keluar()
  const hasil = await daftarGoogle()
  assert.equal(hasil.galat.pesan, 'Email ini sudah terdaftar. Coba masuk saja.')
  assert.equal(stores.sesiStore.ambil(), null)
  assert.equal(stores.warungStore.ambil().nama, 'W')
  assert.equal(stores.barangStore.ambil().length, 1)
})

test('Google di daftar dengan akun belum selesai onboarding melanjutkan tanpa menghapus data', async () => {
  await daftarGoogle()
  simpanWarung({ nama: 'W', lokasi: 'L' })
  keluar()
  const hasil = await daftarGoogle()
  assert.equal(hasil.galat, undefined)
  assert.equal(hasil.lanjut, true)
  assert.equal(hasil.tujuan, '/onboarding/barang')
  assert.equal(stores.warungStore.ambil().nama, 'W')
})

test('Google di masuk tetap memuat data contoh dan menuju beranda', async () => {
  keluar()
  await muatContoh()
  assert.equal(stores.warungStore.ambil().onboardingSelesai, true)
  assert.equal(stores.warungStore.ambil().nama, 'Warung Maju Jaya')
  assert.ok(stores.barangStore.ambil().length > 0)
  assert.equal(stores.sesiStore.ambil().akunId, 'akun-contoh')
  assert.equal(tujuanSetelahMasuk(stores.warungStore.ambil(), stores.barangStore.ambil()), '/beranda')
})
