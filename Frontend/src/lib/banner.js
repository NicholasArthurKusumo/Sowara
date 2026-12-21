export const AMBANG_STOK_SEDIKIT = 5

export function pilihBanner({ prediksi, daftar }) {
  const andal = prediksi?.status === 'ada'
  const perId = new Map((prediksi?.baris ?? []).map((b) => [b.id, b]))
  const butuh = daftar
    .filter((b) => {
      const p = andal ? perId.get(b.id) : null
      if (!p || p.dataKurang) return b.stok < AMBANG_STOK_SEDIKIT
      return p.saran > 0
    })
    .map((b) => ({ ...b, saran: perId.get(b.id)?.saran ?? null }))
  return { varian: butuh.length > 0 ? 'sedikit' : 'aman', barang: butuh, sumber: andal ? 'prediksi' : 'cadangan' }
}
