import { badanAntrean, bisaDikirim } from './transaksiAturan.js'

export function buatPengirim(draf, tambah) {
  const berjalan = new Map()

  async function jalankan(kelompokId) {
    const items = (draf.ambil()[kelompokId]?.items ?? []).filter(bisaDikirim)
    if (!items.length) return []
    const baris = await tambah(kelompokId, items.map(badanAntrean))
    draf.buangItem(kelompokId, items.map((i) => i.uid))
    return items.map((item, i) => ({ uid: item.uid, baris: baris[i] }))
  }

  return (kelompokId) => {
    if (!berjalan.has(kelompokId)) {
      berjalan.set(
        kelompokId,
        jalankan(kelompokId).finally(() => berjalan.delete(kelompokId)),
      )
    }
    return berjalan.get(kelompokId)
  }
}
