import { yakinItem } from './transaksiAturan.js'

export function keputusanOtomatis({ aktif, kelompokId, items, barang }) {
  if (!aktif) return null
  const yakin = items.filter((i) => i.id && yakinItem(i, barang))
  if (!yakin.length) return null
  return yakin.length === items.length ? { kelompokId } : { ids: yakin.map((i) => i.id) }
}
