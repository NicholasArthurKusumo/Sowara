import { pengaturanStore } from '../store/index.js'
import { ringanUntuk } from '../lib/ringan.js'

export function aturPengaturan(bagian) {
  pengaturanStore.ubah((p) => ({ ...p, ...bagian }))
}

export function efekMenyala(efek) {
  return !ringanUntuk(efek)
}

export function gantiEfek() {
  aturPengaturan({ efek: efekMenyala(pengaturanStore.ambil().efek) ? 'ringan' : 'penuh' })
}
