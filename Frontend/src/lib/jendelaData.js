import { useStore } from '../store/buatStore.js'
import { pengaturanStore } from '../store/index.js'
import { geser, hariIni } from './tanggal.js'

export const HARI_TAMPIL = 30

export const tanggalTerawal = (aktif, kini) => (aktif ? geser(hariIni(kini), 1 - HARI_TAMPIL) : null)

export function useTerawal() {
  return tanggalTerawal(useStore(pengaturanStore).simpanSebulan)
}
