import {
  akunStore,
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
  penyesuaianStore,
  prediksiStore,
  sesiStore,
  stokMerekStore,
  warungStore,
} from './index.js'
import { buatHash, ke64 } from '../services/auth.js'
import { cariKatalog } from '../services/katalog.js'
import { infoBarang } from '../services/barang.js'

const HARI_MS = 24 * 60 * 60 * 1000
const GARAM = new Uint8Array(16).fill(7)

const ISI = [
  ['P-beras', 15000, 20],
  ['P-minyak-goreng', 18000, 12],
  ['P-gula-pasir', 17000, 15],
  ['P-telur-ayam-ras', 2500, 60],
  ['P-mie-instan', 3500, 40],
  ['P-kopi-sachet', 1500, 80],
  ['P-air-mineral', 3000, 48],
  ['P-teh', 12000, 18],
]

const BARANG = ISI.filter(([produkId]) => cariKatalog(produkId)).map(([produkId, harga, stok]) => ({
  id: produkId,
  produkId,
  satuan: cariKatalog(produkId).satuan,
  harga,
  stok,
}))

const STOK_MEREK = [
  { barangId: 'P-gula-pasir', merekId: 'M-gulaku', stok: 8 },
  { barangId: 'P-gula-pasir', merekId: 'M-rose-brand', stok: 7 },
  { barangId: 'P-mie-instan', merekId: 'M-indomie', stok: 25 },
  { barangId: 'P-mie-instan', merekId: 'M-mie-sedaap', stok: 15 },
]

const ID = {
  beras: 'P-beras',
  minyak: 'P-minyak-goreng',
  gula: 'P-gula-pasir',
  telur: 'P-telur-ayam-ras',
  mie: 'P-mie-instan',
  kopi: 'P-kopi-sachet',
}

function acak(benih) {
  let x = benih
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296
    return x / 4294967296
  }
}

function pada(hariLalu, jam, menit) {
  const d = new Date()
  d.setDate(d.getDate() - hariLalu)
  d.setHours(jam, menit, 0, 0)
  return d.getTime()
}

function bangunRiwayat() {
  const rand = acak(2026)
  const penjualan = []
  const masuk = []
  for (let hari = 13; hari >= 0; hari -= 1) {
    const banyak = 6 + Math.floor(rand() * 7)
    for (let i = 0; i < banyak; i += 1) {
      const barang = infoBarang(BARANG[Math.floor(rand() * BARANG.length)])
      const jam = 7 + Math.floor(rand() * 13)
      const menit = Math.floor(rand() * 60)
      const waktu = pada(hari, jam, menit)
      if (waktu > Date.now()) continue
      penjualan.push({
        id: `contoh-jual-${hari}-${i}`,
        waktu,
        barangId: barang.id,
        nama: barang.label,
        jumlah: 1 + Math.floor(rand() * 4),
        satuan: barang.satuan,
        hargaSatuan: barang.harga,
      })
    }
    if (hari % 3 === 0) {
      const barang = infoBarang(BARANG[Math.floor(rand() * BARANG.length)])
      masuk.push({
        id: `contoh-masuk-${hari}`,
        waktu: pada(hari, 8, 15),
        barangId: barang.id,
        nama: barang.label,
        jumlah: 10 + Math.floor(rand() * 20),
        satuan: barang.satuan,
      })
    }
  }
  return { penjualan, masuk }
}

function bangunPrediksi(penjualan) {
  const batas = Date.now() - 7 * HARI_MS
  return BARANG.map((b) => {
    const total = penjualan
      .filter((p) => p.barangId === b.id && p.waktu >= batas)
      .reduce((jumlah, p) => jumlah + p.jumlah, 0)
    const rataHarian = Math.round((total / 7) * 10) / 10
    return {
      id: `contoh-prediksi-${b.id}`,
      dibuat: Date.now(),
      barangId: b.id,
      nama: infoBarang(b).label,
      rataHarian,
      hariHabis: rataHarian > 0 ? Math.floor(b.stok / rataHarian) : null,
      nilai: Array.from({ length: 7 }, () => rataHarian),
    }
  })
}

function catatan(id, dibuat, perubahan) {
  return {
    id,
    dibuat,
    jenis: 'terjual',
    ucapan: '',
    barangId: null,
    kandidatIds: [],
    jumlah: 1,
    satuan: '',
    namaUcapan: '',
    produkId: null,
    merekId: null,
    merekNama: null,
    rasa: null,
    tipe: 'pasti',
    ragu: false,
    alasan: '',
    ...perubahan,
  }
}

function antreanHariIni() {
  const sekarang = Date.now()
  return [
    catatan('contoh-a1', sekarang - 6 * 60000, {
      ucapan: 'tiga indomie goreng',
      barangId: ID.mie,
      produkId: 'P-mie-instan',
      merekId: 'M-indomie',
      merekNama: 'Indomie',
      rasa: 'Mi Goreng Original',
      jumlah: 3,
      satuan: 'bungkus',
      namaUcapan: 'indomie goreng',
    }),
    catatan('contoh-a2', sekarang - 5 * 60000, {
      ucapan: 'dua telur',
      barangId: ID.telur,
      produkId: 'P-telur-ayam-ras',
      jumlah: 2,
      satuan: 'butir',
      namaUcapan: 'telur',
    }),
    catatan('contoh-a3', sekarang - 4 * 60000, {
      jenis: 'masuk',
      ucapan: 'gulaku masuk sepuluh kilo',
      barangId: ID.gula,
      produkId: 'P-gula-pasir',
      merekId: 'M-gulaku',
      merekNama: 'Gulaku',
      jumlah: 10,
      satuan: 'kg',
      namaUcapan: 'gulaku',
    }),
    catatan('contoh-a4', sekarang - 3 * 60000, {
      ucapan: 'beras laku lima puluh kilo',
      barangId: ID.beras,
      produkId: 'P-beras',
      jumlah: 50,
      satuan: 'kg',
      namaUcapan: 'beras',
      ragu: true,
      alasan: 'Stok di daftar hanya 20 kg, kurang dari yang kamu sebut.',
    }),
    catatan('contoh-a5', sekarang - 2 * 60000, {
      ucapan: 'kopi lima sachet',
      barangId: ID.kopi,
      produkId: 'P-kopi-sachet',
      jumlah: 5,
      satuan: 'sachet',
      namaUcapan: 'kopi',
    }),
  ]
}

export async function muatContoh() {
  const sudah =
    warungStore.ambil().nama === 'Warung Maju Jaya' &&
    barangStore.ambil().some((b) => b.produkId && !('merekId' in b)) &&
    stokMerekStore.ambil().length > 0
  const lain = akunStore.ambil().filter((a) => a.id !== 'akun-contoh')
  const akun = akunStore.ambil().find((a) => a.id === 'akun-contoh') ?? {
    id: 'akun-contoh',
    nama: 'Bu Sari',
    email: 'contoh@sowara.id',
    sandiHash: await buatHash('contoh1234', GARAM),
    garam: ke64(GARAM),
  }
  akunStore.atur([...lain, akun])
  sesiStore.atur({ akunId: akun.id })
  if (sudah) return
  const { penjualan, masuk } = bangunRiwayat()
  warungStore.atur({ nama: 'Warung Maju Jaya', lokasi: 'Bandung', onboardingSelesai: true })
  barangStore.atur(BARANG)
  stokMerekStore.atur(STOK_MEREK)
  penyesuaianStore.atur([
    {
      id: 'contoh-sesuai-1',
      jenis: 'penyesuaian',
      waktu: pada(4, 17, 30),
      barangId: 'P-gula-pasir',
      nama: 'Gula pasir',
      selisih: -2,
      satuan: cariKatalog('P-gula-pasir').satuan,
    },
  ])
  penjualanStore.atur(penjualan)
  masukStore.atur(masuk)
  prediksiStore.atur(bangunPrediksi(penjualan))
  antreanStore.atur(antreanHariIni())
}

export async function terapkanState(nama) {
  await muatContoh()
  const sekarang = Date.now()
  if (nama === 'kosong') antreanStore.atur([])
  if (nama === 'kemarin') {
    antreanStore.atur([
      catatan('kemarin-1', sekarang - HARI_MS, {
        ucapan: 'dua telur',
        barangId: ID.telur,
        produkId: 'P-telur-ayam-ras',
        jumlah: 2,
        satuan: 'butir',
        namaUcapan: 'telur',
        ragu: true,
        alasan: 'Belum dikonfirmasi dari kemarin.',
      }),
      catatan('kemarin-2', sekarang - HARI_MS + 60000, {
        jenis: 'masuk',
        ucapan: 'minyak masuk lima liter',
        barangId: ID.minyak,
        produkId: 'P-minyak-goreng',
        jumlah: 5,
        satuan: 'liter',
        namaUcapan: 'minyak',
      }),
      ...antreanHariIni().slice(0, 2),
    ])
  }
  if (nama === 'tidak-ketemu') {
    antreanStore.atur([
      catatan('ketemu-1', sekarang - 60000, {
        ucapan: 'sabun cuci dua',
        jumlah: 2,
        namaUcapan: 'sabun cuci',
        produkId: 'P-sabun-cuci-piring',
        tipe: 'belum_dijual',
        ragu: true,
        alasan: 'Barang “sabun cuci” belum ada di daftarmu.',
      }),
      ...antreanHariIni().slice(0, 2),
    ])
  }
  if (nama === 'ambigu') {
    antreanStore.atur([
      catatan('ambigu-1', sekarang - 60000, {
        ucapan: 'sania dua kilo laku',
        jumlah: 2,
        satuan: 'kg',
        namaUcapan: 'sania',
        tipe: 'pilih_kandidat',
        kandidatIds: [ID.beras, ID.minyak, ID.gula],
        ragu: true,
        alasan: 'Pilih barang yang kamu maksud.',
      }),
      ...antreanHariIni().slice(1, 3),
    ])
  }
}
