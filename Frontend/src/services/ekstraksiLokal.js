const ANGKA = {
  nol: 0,
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  seratus: 100,
  setengah: 0.5,
}

const AKSI = {
  laku: 'terjual',
  terjual: 'terjual',
  kejual: 'terjual',
  keluar: 'terjual',
  masuk: 'masuk',
  nambah: 'masuk',
  dateng: 'masuk',
  datang: 'masuk',
  abis: 'habis',
  habis: 'habis',
}

const SATUAN = {
  bungkus: 'bungkus',
  bks: 'bungkus',
  kg: 'kg',
  kilo: 'kg',
  kilogram: 'kg',
  liter: 'liter',
  butir: 'butir',
  botol: 'botol',
  sachet: 'sachet',
  saset: 'sachet',
  kaleng: 'kaleng',
  buah: 'buah',
  pcs: 'buah',
  dus: 'dus',
  pak: 'pak',
  renteng: 'renteng',
  tabung: 'tabung',
  strip: 'strip',
  batang: 'batang',
  galon: 'galon',
  kotak: 'kotak',
  tube: 'tube',
  karung: 'karung',
}

const PEMISAH = new Set(['sama', 'dan', 'terus', 'lalu'])
const KOREKSI = new Set(['eh', 'deng', 'maksudnya', 'ralat'])
const ISI = new Set([
  'tadi',
  'yang',
  'baru',
  'ya',
  'deh',
  'dong',
  'aja',
  'saja',
  'nih',
  'tolong',
  'catat',
  'sih',
  'tuh',
  'itu',
  'ada',
  'lagi',
  'sebanyak',
])

function bagiKalimat(teks) {
  const bersih = teks
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[,;!?]+|\.(?!\d)/g, ' | ')
    .replace(/[^a-z0-9.|\s]/g, ' ')
  const kata = bersih.split(/\s+/).filter(Boolean)
  const segmen = [[]]
  for (const k of kata) {
    if (k === '|' || PEMISAH.has(k)) {
      if (segmen[segmen.length - 1].length) segmen.push([])
    } else {
      segmen[segmen.length - 1].push(k)
    }
  }
  return segmen.filter((s) => s.length)
}

function nilaiAngka(token) {
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token)
  if (token in ANGKA) return ANGKA[token]
  if (token === 'puluh' || token === 'belas' || token === 'ratus') return token
  return null
}

function bacaAngka(token, sebelumnya) {
  const nilai = nilaiAngka(token)
  if (nilai === null) return null
  if (typeof nilai === 'string') {
    if (sebelumnya === null) return null
    if (nilai === 'puluh') return sebelumnya * 10
    if (nilai === 'belas') return sebelumnya + 10
    return sebelumnya * 100
  }
  if (nilai === 0.5 && sebelumnya !== null && Number.isInteger(sebelumnya) && sebelumnya < 10)
    return sebelumnya + 0.5
  if (sebelumnya !== null && sebelumnya % 10 === 0 && sebelumnya >= 10 && nilai < 10)
    return sebelumnya + nilai
  return nilai
}

function urai(kata) {
  const hasil = { nama: [], angka: [], satuan: '', aksi: '', batal: false }
  let sebelumnya = null
  for (let i = 0; i < kata.length; i += 1) {
    const k = kata[i]
    if (KOREKSI.has(k)) {
      hasil.nama = hasil.nama.slice()
      hasil.koreksi = true
      hasil.titikKoreksi = hasil.nama.length
      sebelumnya = null
      continue
    }
    const angka = bacaAngka(k, sebelumnya)
    if (angka !== null) {
      if (sebelumnya !== null) hasil.angka[hasil.angka.length - 1] = angka
      else hasil.angka.push(angka)
      sebelumnya = angka
      continue
    }
    sebelumnya = null
    if (k === 'batal' || k === 'batalin') {
      hasil.batal = true
      continue
    }
    if ((k === 'ga' || k === 'gak' || k === 'nggak') && kata[i + 1] === 'jadi') {
      hasil.batal = true
      i += 1
      continue
    }
    if (k in AKSI) {
      hasil.aksi = AKSI[k]
      continue
    }
    if (k in SATUAN) {
      if (!hasil.satuan) hasil.satuan = SATUAN[k]
      continue
    }
    if (ISI.has(k)) continue
    hasil.nama.push(k)
  }
  if (hasil.koreksi && hasil.titikKoreksi !== undefined) {
    const sesudah = hasil.nama.slice(hasil.titikKoreksi)
    if (sesudah.length) hasil.nama = sesudah
  }
  return hasil
}

function kapital(kata) {
  return kata.join(' ')
}

export function ekstrakLokal(teks) {
  const segmen = bagiKalimat(String(teks ?? '')).map(urai)
  if (segmen.length === 0) return { status: 'tidak_ada_transaksi', transaksi: [] }

  const terakhir = segmen[segmen.length - 1]
  const aksiAkhir = terakhir.aksi
  const transaksi = []

  segmen.forEach((s) => {
    if (s.batal) {
      transaksi.push({
        barang: kapital(s.nama),
        jumlah: 0,
        satuan: '',
        jenis: 'batal',
        harga: null,
        bonus: 0,
        target: s.nama.length ? kapital(s.nama) : 'terakhir',
        catatan: '',
      })
      return
    }
    if (s.nama.length === 0) return
    const jenis = s.aksi || aksiAkhir || 'terjual'
    const jumlah =
      jenis === 'habis' ? 0 : (s.angka[s.angka.length - 1] ?? 1)
    transaksi.push({
      barang: kapital(s.nama),
      jumlah,
      satuan: s.satuan,
      jenis,
      harga: null,
      bonus: 0,
      target: null,
      catatan: '',
    })
  })

  if (transaksi.length === 0) return { status: 'tidak_ada_transaksi', transaksi: [] }
  return { status: 'ok', transaksi }
}
