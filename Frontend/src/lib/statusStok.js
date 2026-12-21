export function statusStok({ stok, prediksi }) {
  if (stok <= 0) {
    return { varian: 5, saran: prediksi && !prediksi.dataKurang ? Math.max(0, prediksi.saran ?? 0) : null }
  }
  if (!prediksi || prediksi.dataKurang) return { varian: 'netral', saran: null }
  const kebutuhan = prediksi.prediksi ?? 0
  const saran = prediksi.saran ?? Math.max(0, kebutuhan - stok)
  if (stok >= kebutuhan || saran <= 0) return { varian: 2, saran: 0 }
  return { varian: 3, saran }
}
