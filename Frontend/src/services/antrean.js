import {
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
  pengaturanStore,
  stokMerekStore,
} from '../store/index.js'
import { awalHari, bulat3, buatId, formatAngka } from '../lib/format.js'
import { cocokkan, cocokkanTeks, namaMerek } from './pencocokan.js'
import { infoBarang, selaraskanTotal } from './barang.js'
import { hargaUntuk } from './daftarBarang.js'
import { bersihkanBilaAktif } from './pengaturan.js'

function barangDari(id) {
  const barang = barangStore.ambil().find((b) => b.id === id)
  return barang ? infoBarang(barang) : null
}

function dasarCatatan(transaksi, ucapan, sekarang) {
  return {
    id: buatId('antrean'),
    dibuat: sekarang,
    jenis: transaksi.jenis,
    ucapan,
    barangId: null,
    kandidatIds: [],
    jumlah: transaksi.jumlah ?? null,
    satuan: transaksi.satuan || '',
    namaUcapan: transaksi.barang,
    produkId: null,
    merekId: null,
    rasa: null,
    merekNama: null,
    tambahMerek: false,
    produkKandidat: [],
    tipe: 'pasti',
    ragu: false,
    alasan: '',
  }
}

function belumAda(hasil, transaksi, produkId = null) {
  hasil.produkId = produkId
  hasil.tipe = produkId ? 'belum_dijual' : 'tidak_ada'
  hasil.ragu = true
  hasil.alasan = `Barang “${transaksi.barang}” belum ada di daftarmu.`
}

function terapkanPencocokan(catatan, transaksi, semuaRagu) {
  const toko = barangStore.ambil()
  const cocok = cocokkan(transaksi.barang)
  const hasil = {
    ...catatan,
    rasa: cocok.rasa,
    merekId: cocok.merekId,
    merekNama: namaMerek(cocok.merekId),
  }

  if (cocok.status === 'satu') {
    hasil.produkId = cocok.produkId
    const dijual = toko.find((b) => b.produkId === cocok.produkId)
    if (dijual) hasil.barangId = dijual.id
    else belumAda(hasil, transaksi, cocok.produkId)
  } else if (cocok.status === 'banyak' || cocok.status === 'mirip') {
    const milik = toko.filter((b) => cocok.ids.includes(b.produkId))
    if (cocok.status === 'banyak' && milik.length === 1) {
      hasil.barangId = milik[0].id
      hasil.produkId = milik[0].produkId
    } else if (milik.length > 0) {
      hasil.tipe = 'pilih_kandidat'
      hasil.kandidatIds = milik.map((b) => b.id)
      hasil.ragu = true
      hasil.alasan =
        cocok.status === 'mirip'
          ? cocok.pesan
          : `Kata “${transaksi.barang}” cocok dengan lebih dari satu barang.`
    } else {
      belumAda(hasil, transaksi, cocok.status === 'mirip' ? cocok.produkId : null)
      if (cocok.status === 'mirip') hasil.alasan = cocok.pesan
      if (cocok.status === 'banyak' && cocok.merekId) {
        hasil.tipe = 'belum_dijual'
        hasil.produkKandidat = cocok.ids
      }
    }
  } else {
    belumAda(hasil, transaksi)
  }

  if (hasil.barangId) {
    const barang = toko.find((b) => b.id === hasil.barangId)
    hasil.satuan = hasil.satuan || barang.satuan
  }

  if (!hasil.ragu && transaksi.jenis === 'ubah_jumlah') {
    hasil.ragu = true
    hasil.alasan = 'Jumlahnya perlu kamu atur lewat Ubah.'
  } else if (hasil.ragu && transaksi.jenis === 'ubah_jumlah' && !hasil.alasan) {
    hasil.alasan = 'Jumlahnya perlu kamu atur lewat Ubah.'
  }

  if (!hasil.ragu && semuaRagu) {
    hasil.ragu = true
    hasil.alasan = 'Sowara kurang yakin dengan catatan ini. Periksa dulu, ya.'
  }

  if (!hasil.ragu && hasil.jenis === 'terjual') {
    const barang = barangDari(hasil.barangId)
    if (barang && hasil.jumlah != null && hasil.jumlah > barang.stok) {
      hasil.ragu = true
      hasil.alasan = `Stok di daftar hanya ${formatAngka(barang.stok)} ${barang.satuan}, kurang dari yang kamu sebut.`
    }
  }
  return hasil
}

export function tambahDariEkstraksi(hasil, ucapan, sekarang = Date.now()) {
  const semuaRagu = hasil.status === 'perlu_konfirmasi'
  const baru = []
  let jumlahBatal = 0

  for (const transaksi of hasil.transaksi) {
    if (transaksi.jenis === 'batal') {
      const antrean = antreanStore.ambil()
      const urut = [...antrean].sort((a, b) => b.dibuat - a.dibuat)
      let sasaran = null
      if (!transaksi.target || transaksi.target === 'terakhir') {
        sasaran = urut[0] ?? null
      } else {
        const cocok = cocokkanTeks(transaksi.target, antrean, (item) => {
          const barang = barangDari(item.barangId)
          return barang ? barang.label : item.namaUcapan
        })
        sasaran = urut.find((item) => cocok.some((c) => c.id === item.id)) ?? null
      }
      if (sasaran) {
        antreanStore.ubah((daftar) => daftar.filter((c) => c.id !== sasaran.id))
        jumlahBatal += 1
      }
      continue
    }
    const dasar = dasarCatatan(transaksi, ucapan, sekarang + baru.length)
    baru.push(terapkanPencocokan(dasar, transaksi, semuaRagu))
  }

  if (baru.length) antreanStore.ubah((daftar) => [...daftar, ...baru])
  const otomatis = konfirmasiOtomatisBaru(baru, sekarang)
  return { dibuat: baru.length, dibatalkan: jumlahBatal, otomatis }
}

export function butuhPengaturan(catatan) {
  if (!catatan.barangId) return true
  if (catatan.jenis === 'habis') return false
  return catatan.jumlah == null || !(catatan.jumlah > 0)
}

function terapkanKonfirmasi(catatan, waktu) {
  const barang = barangDari(catatan.barangId)
  if (!barang) return null
  const satuan = catatan.satuan || barang.satuan

  const keterangan = catatan.merekNama ?? undefined

  const ubahMerek = (selisih) => {
    if (!catatan.merekId) return
    const ada = stokMerekStore
      .ambil()
      .some((r) => r.barangId === barang.id && r.merekId === catatan.merekId)
    if (!ada && !catatan.tambahMerek) return
    stokMerekStore.ubah((daftar) => {
      const dasar = ada
        ? daftar
        : [...daftar, { barangId: barang.id, merekId: catatan.merekId, stok: 0 }]
      return dasar.map((r) =>
        r.barangId === barang.id && r.merekId === catatan.merekId
          ? { ...r, stok: bulat3(Math.max(0, r.stok + selisih)) }
          : r,
      )
    })
    selaraskanTotal(barang.id, waktu)
  }

  if (catatan.jenis === 'habis') {
    barangStore.ubah((daftar) =>
      daftar.map((b) => (b.id === barang.id ? { ...b, stok: 0 } : b)),
    )
    stokMerekStore.ubah((daftar) =>
      daftar.map((r) => (r.barangId === barang.id ? { ...r, stok: 0 } : r)),
    )
    return `Stok ${barang.label} ditandai habis.`
  }

  if (catatan.jenis === 'terjual') {
    barangStore.ubah((daftar) =>
      daftar.map((b) =>
        b.id === barang.id ? { ...b, stok: bulat3(Math.max(0, b.stok - catatan.jumlah)) } : b,
      ),
    )
    ubahMerek(-catatan.jumlah)
    penjualanStore.ubah((daftar) => [
      ...daftar,
      {
        id: buatId('jual'),
        waktu,
        barangId: barang.id,
        nama: barang.label,
        jumlah: catatan.jumlah,
        satuan,
        hargaSatuan: hargaUntuk(barang, catatan.merekId),
        keterangan,
        ...(catatan.otomatis ? { otomatis: true } : {}),
      },
    ])
    return `Tercatat: ${barang.label} ${formatAngka(catatan.jumlah)} ${satuan}.`
  }

  barangStore.ubah((daftar) =>
    daftar.map((b) =>
      b.id === barang.id ? { ...b, stok: bulat3(b.stok + catatan.jumlah) } : b,
    ),
  )
  ubahMerek(catatan.jumlah)
  masukStore.ubah((daftar) => [
    ...daftar,
    {
      id: buatId('masuk'),
      waktu,
      barangId: barang.id,
      nama: barang.label,
      jumlah: catatan.jumlah,
      satuan,
      keterangan,
      ...(catatan.otomatis ? { otomatis: true } : {}),
    },
  ])
  return `Stok ${barang.label} bertambah ${formatAngka(catatan.jumlah)} ${satuan}.`
}

export function konfirmasi(id, sekarang = Date.now()) {
  const catatan = antreanStore.ambil().find((c) => c.id === id)
  if (!catatan || butuhPengaturan(catatan)) return null
  const pesan = terapkanKonfirmasi(catatan, sekarang)
  if (pesan === null) return null
  antreanStore.ubah((daftar) => daftar.filter((c) => c.id !== id))
  bersihkanBilaAktif(sekarang)
  return pesan
}

export function ragu(catatan) {
  if (catatan.ragu || catatan.tipe !== 'pasti') return true
  if (!['terjual', 'masuk', 'habis'].includes(catatan.jenis)) return true
  if (catatan.jenis === 'habis' && catatan.jumlah == null) return true
  if (butuhPengaturan(catatan)) return true
  if (catatan.merekId && !catatan.tambahMerek) {
    const ada = stokMerekStore
      .ambil()
      .some((r) => r.barangId === catatan.barangId && r.merekId === catatan.merekId)
    if (!ada) return true
  }
  return false
}

export function konfirmasiOtomatisBaru(baru, sekarang = Date.now()) {
  if (!pengaturanStore.ambil().konfirmasiOtomatis) return 0
  let jumlah = 0
  for (const catatan of baru) {
    if (ragu(catatan)) continue
    antreanStore.ubah((daftar) =>
      daftar.map((c) => (c.id === catatan.id ? { ...c, otomatis: true } : c)),
    )
    if (konfirmasi(catatan.id, sekarang) !== null) jumlah += 1
  }
  return jumlah
}

export function konfirmasiSemuaJelas(sekarang = Date.now()) {
  const mulai = awalHari(sekarang)
  const sasaran = antreanStore
    .ambil()
    .filter((c) => c.dibuat >= mulai && !c.ragu && !butuhPengaturan(c))
    .sort((a, b) => a.dibuat - b.dibuat)
  let jumlah = 0
  for (const catatan of sasaran) {
    if (konfirmasi(catatan.id, sekarang) !== null) jumlah += 1
  }
  return jumlah
}

export function hapus(id) {
  const catatan = antreanStore.ambil().find((c) => c.id === id) ?? null
  if (catatan) antreanStore.ubah((daftar) => daftar.filter((c) => c.id !== id))
  return catatan
}

export function pulihkan(catatan) {
  if (!catatan) return
  antreanStore.ubah((daftar) =>
    daftar.some((c) => c.id === catatan.id) ? daftar : [...daftar, catatan],
  )
}

export function aturCatatan(id, { barangId, jumlah, jenis }) {
  antreanStore.ubah((daftar) =>
    daftar.map((c) => {
      if (c.id !== id) return c
      const barang = barangDari(barangId)
      const berubahBarang = barangId !== c.barangId
      return {
        ...c,
        barangId,
        jumlah: jenis === 'habis' ? 0 : jumlah,
        jenis,
        kandidatIds: [],
        tipe: 'pasti',
        satuan: berubahBarang ? (barang?.satuan ?? c.satuan) : c.satuan,
        ragu: false,
        alasan: '',
      }
    }),
  )
}

export function aturTambahMerek(id, tambah) {
  antreanStore.ubah((daftar) =>
    daftar.map((c) => (c.id === id ? { ...c, tambahMerek: Boolean(tambah) } : c)),
  )
}

export function pilihKandidat(id, barangId) {
  const barang = barangDari(barangId)
  antreanStore.ubah((daftar) =>
    daftar.map((c) =>
      c.id === id
        ? {
            ...c,
            barangId,
            kandidatIds: [],
            tipe: 'pasti',
            produkId: barang?.produkId ?? c.produkId,
            satuan: c.satuan || barang?.satuan || '',
            ragu: false,
            alasan: '',
          }
        : c,
    ),
  )
}

export function cocokkanUlang(id) {
  const catatan = antreanStore.ambil().find((c) => c.id === id)
  if (!catatan) return
  const dasar = {
    ...catatan,
    barangId: null,
    kandidatIds: [],
    produkId: null,
    merekId: null,
    merekNama: null,
    tambahMerek: false,
    tipe: 'pasti',
    ragu: false,
    alasan: '',
  }
  const baru = terapkanPencocokan(dasar, {
    barang: catatan.namaUcapan,
    jenis: catatan.jenis,
  }, false)
  antreanStore.ubah((daftar) => daftar.map((c) => (c.id === id ? baru : c)))
}
