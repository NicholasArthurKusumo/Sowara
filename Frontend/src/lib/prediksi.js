import { prediksi } from './apiSowara.js'

export async function ambilPrediksi(ambil = prediksi, sinyal) {
  let jawaban
  try {
    jawaban = await ambil(sinyal)
  } catch (galat) {
    if (galat.status === 404 || galat.status === 501) return { status: 'belum', baris: [] }
    throw galat
  }
  if (!Array.isArray(jawaban?.barang)) throw new Error('Jawaban prediksi tidak dikenali.')
  const baris = jawaban.barang.map((b) => ({
    id: b.barangId,
    nama: b.nama,
    satuan: b.satuan,
    stok: b.stok,
    prediksi: b.kebutuhan,
    cukup: b.hariTersisa,
    saran: b.saranBeli,
    dataKurang: Boolean(b.dataKurang),
  }))
  return { status: baris.length ? 'ada' : 'kosong', horizon: jawaban.horizonHari, baris }
}
