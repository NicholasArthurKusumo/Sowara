const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')
const REQUEST_TIMEOUT_MS = 35000

const HTTP_MESSAGES = {
  400: 'Rekaman tidak bisa dibaca. Coba rekam ulang.',
  413: 'Rekamannya terlalu besar. Coba rekam lebih singkat.',
  415: 'Format rekaman dari browser ini belum didukung.',
  503: 'Layanan transkripsi sedang mati atau terlalu lama menjawab. Coba lagi sebentar.',
}

function extensionFor(mimeType) {
  if (mimeType.includes('mp4')) return 'm4a'
  if (mimeType.includes('ogg')) return 'ogg'
  return 'webm'
}

export async function transcribe(blob) {
  const form = new FormData()
  form.append('audio', blob, `rekaman.${extensionFor(blob.type)}`)

  let response
  try {
    response = await fetch(`${API_URL}/api/stt/transcribe`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new Error(
      'Server tidak bisa dihubungi. Pastikan backend sudah menyala.',
    )
  }

  if (!response.ok) {
    throw new Error(
      HTTP_MESSAGES[response.status] ??
        'Server sedang bermasalah. Coba lagi nanti.',
    )
  }

  return response.json().catch(() => {
    throw new Error('Jawaban server tidak bisa dibaca. Coba lagi.')
  })
}
