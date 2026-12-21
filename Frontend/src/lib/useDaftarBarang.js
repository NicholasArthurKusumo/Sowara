import { useMemo } from 'react'
import * as api from './apiSowara.js'
import { petakanDaftar } from './barangApi.js'
import { terapkanSembunyi, useBarangSembunyi } from './barangSembunyi.js'
import { ambilPrediksi } from './prediksi.js'
import { useMuat } from './useMuat.js'

const KOSONG = []
const BELUM = { status: 'belum', baris: [] }

export function useDaftarBarang() {
  const muat = useMuat((sinyal) => api.daftarBarang(sinyal).then(petakanDaftar))
  const { warung, sembunyi } = useBarangSembunyi()
  const semua = muat.data ?? KOSONG
  const daftar = useMemo(() => terapkanSembunyi(semua, sembunyi), [semua, sembunyi])
  return { muat, daftar, semua, warung, sembunyi }
}

export function usePrediksi() {
  const muat = useMuat((sinyal) => ambilPrediksi(api.prediksi, sinyal).catch(() => BELUM))
  return { siap: muat.siap, prediksi: muat.data ?? BELUM, ulang: muat.ulang }
}
