import {
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
} from '../store/index.js'
import { awalHari, buatId } from '../lib/format.js'
import { cocokkan } from './pencocokan.js'

function barangDari(id) {
  return barangStore.ambil().find((b) => b.id === id) ?? null
}

function jumlahDasar(item, barang) {
  if (item.satuan === 'dus' && barang.isiPerDus > 1) {
    return item.jumlah * barang.isiPerDus
  }
  return item.jumlah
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
    ragu: false,
    alasan: '',
  }
}

function terapkanPencocokan(catatan, transaksi, semuaRagu) {
  const daftar = barangStore.ambil()
  const cocok = cocokkan(transaksi.barang, daftar)
  const hasil = { ...catatan }

  if (cocok.status === 'satu') {
    const barang = daftar.find((b) => b.id === cocok.ids[0])
    hasil.barangId = barang.id
    hasil.satuan = hasil.satuan || barang.satuan
  } else if (cocok.status === 'banyak') {
    hasil.kandidatIds = cocok.ids
    hasil.ragu = true
    hasil.alasan = `Kata “${transaksi.barang}” cocok dengan lebih dari satu barang.`
  } else {
    hasil.ragu = true
    hasil.alasan = `Barang “${transaksi.barang}” belum ada di daftarmu.`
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
    if (barang && hasil.jumlah != null && jumlahDasar(hasil, barang) > barang.stok) {
      hasil.ragu = true
      hasil.alasan = `Stok di daftar hanya ${barang.stok} ${barang.satuan}, kurang dari yang kamu sebut.`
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
        const cocok = cocokkan(transaksi.target, antrean, (item) => {
          const barang = barangDari(item.barangId)
          return barang ? barang.nama : item.namaUcapan
        })
        sasaran = urut.find((item) => cocok.ids.includes(item.id)) ?? null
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
  return { dibuat: baru.length, dibatalkan: jumlahBatal }
}

export function butuhPengaturan(catatan) {
  if (!catatan.barangId) return true
  if (catatan.jenis === 'habis') return false
  return catatan.jumlah == null || !(catatan.jumlah > 0)
}

function terapkanKonfirmasi(catatan, waktu) {
  const barang = barangDari(catatan.barangId)
  if (!barang) return null
  const satuanBarang = barang.satuan

  if (catatan.jenis === 'habis') {
    barangStore.ubah((daftar) =>
      daftar.map((b) => (b.id === barang.id ? { ...b, stok: 0 } : b)),
    )
    return `Stok ${barang.nama} ditandai habis.`
  }

  const dasar = jumlahDasar(catatan, barang)
  if (catatan.jenis === 'terjual') {
    barangStore.ubah((daftar) =>
      daftar.map((b) =>
        b.id === barang.id ? { ...b, stok: Math.max(0, b.stok - dasar) } : b,
      ),
    )
    penjualanStore.ubah((daftar) => [
      ...daftar,
      {
        id: buatId('jual'),
        waktu,
        barangId: barang.id,
        nama: barang.nama,
        jumlah: catatan.jumlah,
        satuan: catatan.satuan || satuanBarang,
        hargaSatuan: barang.harga,
      },
    ])
    return `Tercatat: ${barang.nama} ${catatan.jumlah} ${catatan.satuan || satuanBarang}.`
  }

  barangStore.ubah((daftar) =>
    daftar.map((b) => (b.id === barang.id ? { ...b, stok: b.stok + dasar } : b)),
  )
  masukStore.ubah((daftar) => [
    ...daftar,
    {
      id: buatId('masuk'),
      waktu,
      barangId: barang.id,
      nama: barang.nama,
      jumlah: catatan.jumlah,
      satuan: catatan.satuan || satuanBarang,
    },
  ])
  return `Stok ${barang.nama} bertambah ${catatan.jumlah} ${catatan.satuan || satuanBarang}.`
}

export function konfirmasi(id, sekarang = Date.now()) {
  const catatan = antreanStore.ambil().find((c) => c.id === id)
  if (!catatan || butuhPengaturan(catatan)) return null
  const pesan = terapkanKonfirmasi(catatan, sekarang)
  if (pesan === null) return null
  antreanStore.ubah((daftar) => daftar.filter((c) => c.id !== id))
  return pesan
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
        satuan: berubahBarang ? (barang?.satuan ?? c.satuan) : c.satuan,
        ragu: false,
        alasan: '',
      }
    }),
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
  const cocok = cocokkan(catatan.namaUcapan, barangStore.ambil())
  if (cocok.status === 'satu') pilihKandidat(id, cocok.ids[0])
}
