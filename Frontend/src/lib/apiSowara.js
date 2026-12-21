const BATAS_MS = 20000
const BATAS_EKSTRAKSI_MS = 35000

async function minta(jalur, { method = 'GET', badan, batas = BATAS_MS, tetapKirim = false, sinyal } = {}) {
  let respons
  try {
    respons = await fetch(`/api${jalur}`, {
      method,
      keepalive: tetapKirim,
      headers: badan === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: badan === undefined ? undefined : JSON.stringify(badan),
      signal: sinyal ? AbortSignal.any([sinyal, AbortSignal.timeout(batas)]) : AbortSignal.timeout(batas),
    })
  } catch {
    throw new Error('Server tidak bisa dihubungi. Cek koneksi, lalu coba lagi.')
  }
  if (respons.status === 204) return null
  const data = await respons.json().catch(() => null)
  if (!respons.ok || !data) {
    throw Object.assign(new Error(data?.msg ?? 'Server sedang bermasalah. Coba lagi.'), { status: respons.status })
  }
  return data
}

export const ekstraksi = async (teks) =>
  (await minta('/ekstraksi', { method: 'POST', badan: { teks }, batas: BATAS_EKSTRAKSI_MS })).data

export const daftarBarang = async (sinyal) => (await minta('/barang', { sinyal })).data

export const tambahBarang = async (badan) => (await minta('/barang', { method: 'POST', badan })).data

export const ubahBarang = async (id, badan) => (await minta(`/barang/${id}`, { method: 'PATCH', badan })).data

export const aturStokMerek = (id, badan) => minta(`/barang/${id}/stok-merek`, { method: 'PUT', badan })

export const daftarAntrean = async () => (await minta('/antrean')).data

export const tambahAntrean = async (kelompokId, transaksi) =>
  (await minta('/antrean', { method: 'POST', badan: { kelompokId, transaksi } })).data

export const konfirmasiAntrean = async (badan) =>
  (await minta('/antrean/konfirmasi', { method: 'POST', badan })).data

export const hapusKelompok = (kelompokId) =>
  minta(`/antrean/kelompok/${encodeURIComponent(kelompokId)}`, { method: 'DELETE' })

export const ubahBaris = async (id, badan) =>
  (await minta(`/antrean/${id}`, { method: 'PATCH', badan, tetapKirim: true })).data

export const hapusBaris = (id) => minta(`/antrean/${id}`, { method: 'DELETE' })

export const ringkasanHari = async (tanggal, sinyal) => (await minta(`/penjualan/ringkasan?tanggal=${tanggal}`, { sinyal })).data

export const transaksiHarian = (tanggal, sinyal) => minta(`/transaksi-harian?tanggal=${tanggal}`, { sinyal })

export const hapusDataTransaksi = async () => (await minta('/data-transaksi', { method: 'DELETE' })).data

export const prediksi = (sinyal) => minta('/prediksi', { sinyal })

export const riwayatBarang = async (id, rentang, sinyal) =>
  (await minta(`/barang/${id}/riwayat?rentang=${rentang}`, { sinyal })).data
