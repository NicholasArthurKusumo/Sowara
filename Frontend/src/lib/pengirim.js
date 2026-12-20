import { tambahAntrean } from './apiSowara.js'
import { drafStore } from './drafStore.js'
import { buatPengirim } from './kirimDraf.js'

export const kirim = buatPengirim(drafStore, tambahAntrean)
