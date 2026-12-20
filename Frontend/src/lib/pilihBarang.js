import * as api from './apiSowara.js'
import { drafStore } from './drafStore.js'
import { kirim } from './pengirim.js'
import { terapkanBarang } from './transaksiAturan.js'

export const KUNCI_TANDA = 'sowara.v1.dipilih'

export function bacaTanda() {
  try {
    return JSON.parse(window.localStorage.getItem(KUNCI_TANDA)) ?? {}
  } catch {
    return {}
  }
}

function tandai(id, barangId) {
  try {
    window.localStorage.setItem(KUNCI_TANDA, JSON.stringify({ ...bacaTanda(), [id]: barangId }))
  } catch {
    return
  }
}

export async function simpanPilihan(kelompokId, item, barang) {
  if (item.id) {
    await api.ubahBaris(item.id, { barang_id: barang.id })
    tandai(item.id, barang.id)
    return (await api.daftarAntrean()).find((baris) => baris.id === item.id)
  }
  drafStore.ubahItem(kelompokId, item.uid, terapkanBarang(item, barang))
  await kirim(kelompokId)
}
