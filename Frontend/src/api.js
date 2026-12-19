const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      signal: AbortSignal.timeout(15000),
      ...options,
    })
  } catch {
    throw new Error(
      'Server tidak bisa dihubungi. Pastikan backend sudah menyala.',
    )
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(body?.msg ?? 'Server sedang bermasalah. Coba lagi nanti.')
  }
  return body
}

export const getBarang = () => request('/barang')

export const tambahBarang = (data) =>
  request('/barang', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const getPrediksi = (sumber) =>
  request(sumber ? `/prediksi?sumber=${sumber}` : '/prediksi')
