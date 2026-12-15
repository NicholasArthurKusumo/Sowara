import { ekstrakLokal } from './ekstraksiLokal.js'

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const BATAS_MS = 12000

function valid(data) {
  return (
    data &&
    ['ok', 'perlu_konfirmasi', 'tidak_ada_transaksi'].includes(data.status) &&
    Array.isArray(data.transaksi)
  )
}

export async function ekstrak(teks) {
  let respons
  try {
    respons = await fetch(`${API_URL}/api/ekstraksi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: teks }),
      signal: AbortSignal.timeout(BATAS_MS),
    })
  } catch {
    return { ...ekstrakLokal(teks), sumber: 'lokal' }
  }

  if (respons.status === 404 || respons.status >= 500) {
    return { ...ekstrakLokal(teks), sumber: 'lokal' }
  }
  if (!respons.ok) throw new Error('Ekstraksi gagal.')

  const data = await respons.json().catch(() => null)
  if (!valid(data)) return { ...ekstrakLokal(teks), sumber: 'lokal' }
  return { ...data, sumber: 'server' }
}
