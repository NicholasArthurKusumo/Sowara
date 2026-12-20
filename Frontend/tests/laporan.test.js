import { test } from 'node:test'
import assert from 'node:assert/strict'

const t = await import('../src/lib/tanggal.js')
const { getMinggu } = await import('../src/lib/minggu.js')
const l = await import('../src/lib/laporan.js')
const { default: PagarHalaman } = await import('../src/lib/PagarHalaman.js')

const KINI = Date.parse('2027-01-03T05:00:00.000Z')

const baris = (id, lain) => ({ id, barang_id: 1, barang_nama: 'beras', jumlah: 2, satuan: 'kg', jenis: 'terjual', waktu: '2026-12-31T09:05:00.000+07:00', hargaSatuan: 15000, total: 30000, ...lain })

test('jendela 7 hari melewati batas bulan dan tahun', () => {
  assert.deepEqual(t.jendela7('2027-01-03'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  assert.equal(t.jendela7('2026-03-02')[0], '2026-02-24')
})

test('judul rentang dan nama hari', () => {
  assert.equal(t.rentang('2026-12-12', '2026-12-18'), '12-18 Desember')
  assert.equal(t.rentang('2026-11-28', '2026-12-04'), '28 Nov - 4 Des')
  assert.equal(t.rentang('2026-12-28', '2027-01-03'), '28 Des - 3 Jan')
  assert.equal(t.namaHari('2026-12-18'), 'Jumat, 18 Desember')
})

test('akhir di masa depan atau tidak sah dialihkan ke hari ini', () => {
  assert.deepEqual(t.akhirMinggu('', KINI), { tanggal: '2027-01-03', alihkan: false })
  assert.deepEqual(t.akhirMinggu('?akhir=2026-12-18', KINI), { tanggal: '2026-12-18', alihkan: false })
  for (const salah of ['2027-01-04', '2026-02-30', 'abc']) {
    assert.deepEqual(t.akhirMinggu(`?akhir=${salah}`, KINI), { tanggal: '2027-01-03', alihkan: true }, salah)
  }
})

test('paket mingguan: 7 hari lama ke baru, hitungan dijumlahkan, hanya baris terkonfirmasi', async () => {
  const sinyal = new AbortController().signal
  const diminta = []
  const paket = await getMinggu({
    akhir: '2027-01-03',
    sinyal,
    ambil: async (tanggal, s) => {
      diminta.push([tanggal, s === sinyal])
      return { data: tanggal === '2026-12-31' ? [baris(1), baris(2, { status: 'menunggu' })] : [] }
    },
    ambilRingkasan: async () => ({ pembelian: { terkonfirmasi: 1 }, penjualan: { terkonfirmasi: 2 } }),
    ambilBarang: async () => [{ id: 1, satuan: 'kg' }],
  })
  assert.equal(diminta.length, 7)
  assert.ok(diminta.every(([, sama]) => sama))
  assert.equal(paket.hari[0].tanggal, '2026-12-28')
  assert.equal(paket.hari[6].tanggal, '2027-01-03')
  assert.deepEqual(paket.hari[3].baris.map((b) => b.id), [1])
  assert.equal(paket.deret.length, 7)
  assert.equal(paket.masuk, 7)
  assert.equal(paket.terjual, 14)
  assert.equal(paket.jumlahBaris, 1)
})

test('paket mingguan gagal bila satu hari gagal', async () => {
  await assert.rejects(
    getMinggu({
      akhir: '2027-01-03',
      ambil: async (tanggal) => {
        if (tanggal === '2027-01-01') throw new Error('putus')
        return { data: [] }
      },
      ambilRingkasan: async () => ({ pembelian: { terkonfirmasi: 0 }, penjualan: { terkonfirmasi: 0 } }),
      ambilBarang: async () => [],
    }),
    /putus/,
  )
})

const HARI = [
  {
    tanggal: '2026-12-31',
    baris: [
      baris(2, { barang_nama: 'teh "botol";\nbesar', jenis: 'masuk', jumlah: 3, satuan: null, waktu: '2026-12-31T14:30:00.000+07:00', hargaSatuan: 2000, total: 6000 }),
      baris(1),
      baris(3, { status: 'menunggu' }),
    ],
  },
  { tanggal: '2027-01-01', baris: [baris(4, { jenis: 'masuk', waktu: '2027-01-01T08:00:00.000+07:00', hargaSatuan: 0, total: 0 })] },
]
const BARANG = [{ id: 1, satuan: 'dus' }]
const nilaiSel = (sel) => sel.map((b) => b.map((s) => s?.value ?? null))

test('lembar ekspor: urut waktu, tanda uang, harga kosong, hanya terkonfirmasi', () => {
  const sel = nilaiSel(l.susunSel(HARI, BARANG))
  assert.deepEqual(sel[0], ['Tanggal', 'Jam dicatat', 'Barang', 'Jenis', 'Jumlah', 'Satuan', 'Harga satuan', 'Total'])
  assert.deepEqual(sel[1], ['2026-12-31', '09.05', 'beras', 'Keluar', 2, 'kg', 15000, 30000])
  assert.deepEqual(sel[2], ['2026-12-31', '14.30', 'teh "botol";\nbesar', 'Masuk', 3, 'dus', 2000, -6000])
  assert.deepEqual(sel[3], ['2027-01-01', '08.00', 'beras', 'Masuk', 2, 'kg', null, null])
  assert.deepEqual(sel.slice(4), [
    [],
    ['Total pembelian', 6000],
    ['Total penjualan', 30000],
    ['Keuntungan', 24000],
    ['Catatan', 'Harga beli belum diisi untuk sebagian barang'],
  ])
})

test('uang di lembar ekspor berupa angka, teks tetap teks', () => {
  const sel = l.susunSel(HARI, BARANG)
  assert.equal(sel[1][6].type, Number)
  assert.equal(sel[1][7].type, Number)
  assert.equal(sel[2][2].type, String)
})

test('nama berkas per layar', () => {
  assert.equal(l.namaBerkas('harian', [{ tanggal: '2026-12-18' }]), 'sowara-harian-2026-12-18')
  const minggu = t.jendela7('2026-12-18').map((tanggal) => ({ tanggal }))
  assert.equal(l.namaBerkas('mingguan', minggu), 'sowara-mingguan-2026-12-12_2026-12-18')
  assert.equal(l.namaBerkas('analisa', minggu), 'sowara-analisa-7-hari-2026-12-18')
})

function cari(elemen, jenis) {
  if (!elemen || typeof elemen !== 'object') return null
  if (elemen.type === jenis) return elemen
  for (const anak of [elemen.props?.children].flat()) {
    const hasil = cari(anak, jenis)
    if (hasil) return hasil
  }
  return null
}

function pagar(props) {
  const p = new PagarHalaman(props)
  p.setState = (baru) => Object.assign((p.state = { ...p.state }), baru)
  return p
}

test('pagar halaman menampilkan isi, lalu pengganti setelah gagal', () => {
  const p = pagar({ children: 'isi' })
  assert.equal(p.render(), 'isi')
  p.state = { ...p.state, ...PagarHalaman.getDerivedStateFromError(new Error('chunk')) }
  const tampil = p.render()
  assert.equal(tampil.props.role, 'alert')
  assert.equal(cari(tampil, 'p').props.children, 'Halaman gagal dimuat. Periksa koneksi lalu coba lagi.')
})

test('coba lagi memuat ulang bila online, menahan diri bila offline', () => {
  let ulang = 0
  let online = false
  const p = pagar({ muatUlang: () => ulang++, online: () => online })
  p.state = PagarHalaman.getDerivedStateFromError(new Error('chunk'))
  cari(p.render(), 'button').props.onClick()
  assert.equal(ulang, 0)
  assert.equal(p.state.offline, true)
  online = true
  cari(p.render(), 'button').props.onClick()
  assert.equal(ulang, 1)
})
