import {
  antreanStore,
  barangStore,
  masukStore,
  penjualanStore,
  penyesuaianStore,
  prediksiStore,
  stokMerekStore,
} from './index.js'

export function migrasiData() {
  if (barangStore.ambil().some((b) => !b.produkId || 'merekId' in b)) {
    barangStore.atur([])
    antreanStore.atur([])
    penjualanStore.atur([])
    masukStore.atur([])
    prediksiStore.atur([])
    stokMerekStore.atur([])
    penyesuaianStore.atur([])
  }
}
