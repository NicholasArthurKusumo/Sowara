import {
  akunStore,
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
  prediksiStore,
  sesiStore,
  warungStore,
} from './index.js'
import { buatHash, ke64 } from '../services/auth.js'

const HARI_MS = 24 * 60 * 60 * 1000
const GARAM = new Uint8Array(16).fill(7)

const BARANG = [
  { id: 'P-beras', nama: 'Beras', foto: '/assets/barang/beras.png', satuan: 'kg', isiPerDus: 1, harga: 15000, stok: 20 },
  { id: 'P-minyak-goreng', nama: 'Minyak goreng', foto: '/assets/barang/minyak-goreng.png', satuan: 'liter', isiPerDus: 1, harga: 18000, stok: 12 },
  { id: 'P-gula-pasir', nama: 'Gula pasir', foto: '/assets/barang/gula-pasir.png', satuan: 'kg', isiPerDus: 1, harga: 17000, stok: 15 },
  { id: 'P-telur-ayam-ras', nama: 'Telur ayam ras', foto: '/assets/barang/telur-ayam-ras.png', satuan: 'butir', isiPerDus: 1, harga: 2500, stok: 60 },
  { id: 'P-mie-instan', nama: 'Indomie goreng', foto: '/assets/barang/mie-instan.png', satuan: 'bungkus', isiPerDus: 40, harga: 3500, stok: 40 },
  { id: 'contoh-indomie-soto', nama: 'Indomie soto', foto: '/assets/barang/mie-instan.png', satuan: 'bungkus', isiPerDus: 40, harga: 3300, stok: 25 },
  { id: 'P-kopi-sachet', nama: 'Kopi sachet', foto: '/assets/barang/kopi-sachet.png', satuan: 'sachet', isiPerDus: 1, harga: 1500, stok: 80 },
  { id: 'P-air-mineral', nama: 'Air mineral', foto: '/assets/barang/air-mineral.png', satuan: 'botol', isiPerDus: 24, harga: 4000, stok: 30 },
]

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
      const barang = BARANG[Math.floor(rand() * BARANG.length)]
      const jam = 7 + Math.floor(rand() * 13)
      const menit = Math.floor(rand() * 60)
      const waktu = pada(hari, jam, menit)
      if (waktu > Date.now()) continue
      penjualan.push({
        id: `contoh-jual-${hari}-${i}`,
        waktu,
        barangId: barang.id,
        nama: barang.nama,
        jumlah: 1 + Math.floor(rand() * 4),
        satuan: barang.satuan,
        hargaSatuan: barang.harga,
      })
    }
    if (hari % 3 === 0) {
      const barang = BARANG[Math.floor(rand() * BARANG.length)]
      masuk.push({
        id: `contoh-masuk-${hari}`,
        waktu: pada(hari, 8, 15),
        barangId: barang.id,
        nama: barang.nama,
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
      nama: b.nama,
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
      barangId: 'P-mie-instan',
      jumlah: 3,
      satuan: 'bungkus',
      namaUcapan: 'indomie goreng',
    }),
    catatan('contoh-a2', sekarang - 5 * 60000, {
      ucapan: 'dua telur',
      barangId: 'P-telur-ayam-ras',
      jumlah: 2,
      satuan: 'butir',
      namaUcapan: 'telur',
    }),
    catatan('contoh-a3', sekarang - 4 * 60000, {
      jenis: 'masuk',
      ucapan: 'gula masuk sepuluh kilo',
      barangId: 'P-gula-pasir',
      jumlah: 10,
      satuan: 'kg',
      namaUcapan: 'gula',
    }),
    catatan('contoh-a4', sekarang - 3 * 60000, {
      ucapan: 'beras laku lima puluh kilo',
      barangId: 'P-beras',
      jumlah: 50,
      satuan: 'kg',
      namaUcapan: 'beras',
      ragu: true,
      alasan: 'Stok di daftar hanya 20 kg, kurang dari yang kamu sebut.',
    }),
    catatan('contoh-a5', sekarang - 2 * 60000, {
      ucapan: 'kopi lima sachet',
      barangId: 'P-kopi-sachet',
      jumlah: 5,
      satuan: 'sachet',
      namaUcapan: 'kopi',
    }),
  ]
}

export async function muatContoh() {
  const sudah = warungStore.ambil().nama === 'Warung Maju Jaya' && barangStore.ambil().length > 0
  if (sudah) return
  const { penjualan, masuk } = bangunRiwayat()
  const akun = {
    id: 'akun-contoh',
    nama: 'Bu Sari',
    email: 'contoh@sowara.id',
    sandiHash: await buatHash('contoh1234', GARAM),
    garam: ke64(GARAM),
  }
  akunStore.atur([akun])
  sesiStore.atur({ akunId: akun.id })
  warungStore.atur({ nama: 'Warung Maju Jaya', lokasi: 'Bandung', onboardingSelesai: true })
  barangStore.atur(BARANG)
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
        barangId: 'P-telur-ayam-ras',
        jumlah: 2,
        satuan: 'butir',
        namaUcapan: 'telur',
        ragu: true,
        alasan: 'Belum dikonfirmasi dari kemarin.',
      }),
      catatan('kemarin-2', sekarang - HARI_MS + 60000, {
        jenis: 'masuk',
        ucapan: 'minyak masuk lima liter',
        barangId: 'P-minyak-goreng',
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
        ragu: true,
        alasan: 'Barang “sabun cuci” belum ada di daftarmu.',
      }),
      ...antreanHariIni().slice(0, 2),
    ])
  }
  if (nama === 'ambigu') {
    antreanStore.atur([
      catatan('ambigu-1', sekarang - 60000, {
        ucapan: 'indomie tiga',
        jumlah: 3,
        namaUcapan: 'indomie',
        kandidatIds: ['P-mie-instan', 'contoh-indomie-soto'],
        ragu: true,
        alasan: 'Kata “indomie” cocok dengan lebih dari satu barang.',
      }),
      ...antreanHariIni().slice(1, 3),
    ])
  }
}
