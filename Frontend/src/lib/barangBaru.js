import { bulat3 } from './format.js'

const kecil = (teks) => teks.trim().toLowerCase()

export function belumTerdaftar(katalog, daftar) {
  const sudah = new Set(daftar.map((b) => kecil(b.nama)))
  return katalog.filter((k) => !sudah.has(kecil(k.nama)))
}

export function badanBarang(katalog, isian) {
  if (!isian?.length) return null
  const utama = isian.find((r) => r.merekId === null) ?? isian[0]
  return {
    barang: {
      nama: katalog.nama,
      satuan: utama.satuan || katalog.satuan,
      harga: Math.round(utama.harga ?? 0),
      hargaBeli: utama.hargaBeli === null || utama.hargaBeli === undefined ? null : Math.round(utama.hargaBeli),
    },
    merek: isian.map((r) => ({
      merek_id: r.merekId === null ? 'Tanpa Merek' : (katalog.merek.find((m) => m.merekId === r.merekId)?.nama ?? r.merekId),
      stok: bulat3(r.stok ?? 0),
    })),
  }
}

export async function daftarkanBarang(badan, api) {
  if (!badan) throw new Error('Lengkapi harga dan merek barang ini dulu.')
  let barang
  try {
    barang = await api.tambahBarang(badan.barang)
  } catch (galat) {
    if (galat.status !== 409) throw galat
    const lama = (await api.daftarBarang()).find((b) => kecil(b.nama) === kecil(badan.barang.nama))
    if (!lama) throw galat
    const { harga, hargaBeli } = badan.barang
    barang = await api.ubahBarang(lama.id, { harga, hargaBeli })
  }
  await api.aturStokMerek(barang.id, badan.merek)
  return barang
}

export async function daftarkanSemua(daftar, kirimSatu, saatMaju = () => {}) {
  const berhasil = []
  const gagal = {}
  for (const [urutan, item] of daftar.entries()) {
    saatMaju(urutan + 1, daftar.length)
    try {
      await kirimSatu(item)
      berhasil.push(item.id)
    } catch (galat) {
      gagal[item.id] = galat.message
    }
  }
  return { berhasil, gagal }
}
