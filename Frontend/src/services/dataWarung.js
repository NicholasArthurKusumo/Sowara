import { hapusDataTransaksi } from '../lib/apiSowara.js'
import { drafStore, teksStore } from '../lib/drafStore.js'

export async function hapusSemuaTransaksi({ api = hapusDataTransaksi, draf = drafStore, teks = teksStore } = {}) {
  const hasil = await api()
  draf.kosongkan()
  teks.kosongkan()
  return hasil
}
