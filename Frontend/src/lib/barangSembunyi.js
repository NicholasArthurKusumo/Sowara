import { useSyncExternalStore } from 'react'
import { sesiStore } from '../store/index.js'

const PREFIKS = 'sowara.v1.barangSembunyi.'
const PREFIKS_MEREK = 'sowara.v1.merekSembunyi.'
const PERUBAHAN = 'sowara:sembunyi'

export const kunciWarung = (sesi) => String(sesi?.akunId ?? 'tamu')

const kunciBarang = (warung) => `${PREFIKS}${warung}`
const kunciMerek = (warung, barangId) => `${PREFIKS_MEREK}${warung}.${barangId}`

function simpananBawaan() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function bacaDaftar(kunci, simpanan = simpananBawaan()) {
  try {
    const nilai = JSON.parse(simpanan?.getItem(kunci) ?? '[]')
    return Array.isArray(nilai) ? nilai : []
  } catch {
    return []
  }
}

function tulisDaftar(kunci, daftar, simpanan) {
  try {
    simpanan?.setItem(kunci, JSON.stringify(daftar))
  } catch {
    return daftar
  }
  globalThis.dispatchEvent?.(new Event(PERUBAHAN))
  return daftar
}

export const bacaSembunyi = (warung, simpanan) => bacaDaftar(kunciBarang(warung), simpanan)

export function sembunyikan(warung, ids, simpanan = simpananBawaan()) {
  const kunci = kunciBarang(warung)
  return tulisDaftar(kunci, [...new Set([...bacaDaftar(kunci, simpanan), ...ids])], simpanan)
}

export function tampilkanLagi(warung, ids, simpanan = simpananBawaan()) {
  const kunci = kunciBarang(warung)
  const lepas = new Set(ids)
  return tulisDaftar(kunci, bacaDaftar(kunci, simpanan).filter((id) => !lepas.has(id)), simpanan)
}

export const terapkanSembunyi = (daftar, sembunyi) => {
  const tutup = new Set(sembunyi)
  return daftar.filter((b) => !tutup.has(b.id))
}

export const bacaMerekSembunyi = (warung, barangId, simpanan) => bacaDaftar(kunciMerek(warung, barangId), simpanan)

export function sembunyikanMerek(warung, barangId, merekId, simpanan = simpananBawaan()) {
  const kunci = kunciMerek(warung, barangId)
  return tulisDaftar(kunci, [...new Set([...bacaDaftar(kunci, simpanan), merekId])], simpanan)
}

export function tampilkanMerekLagi(warung, barangId, merekId, simpanan = simpananBawaan()) {
  const kunci = kunciMerek(warung, barangId)
  return tulisDaftar(kunci, bacaDaftar(kunci, simpanan).filter((m) => m !== merekId), simpanan)
}

function langganan(panggil) {
  window.addEventListener(PERUBAHAN, panggil)
  window.addEventListener('storage', panggil)
  return () => {
    window.removeEventListener(PERUBAHAN, panggil)
    window.removeEventListener('storage', panggil)
  }
}

const jepretan = new Map()

function ambilStabil(kunci) {
  let mentah = null
  try {
    mentah = window.localStorage.getItem(kunci)
  } catch {
    mentah = null
  }
  const lama = jepretan.get(kunci)
  if (lama && lama.mentah === mentah) return lama.nilai
  const nilai = bacaDaftar(kunci)
  jepretan.set(kunci, { mentah, nilai })
  return nilai
}

const KOSONG = []

export function useBarangSembunyi() {
  const warung = kunciWarung(sesiStore.ambil())
  const kunci = kunciBarang(warung)
  const sembunyi = useSyncExternalStore(langganan, () => ambilStabil(kunci), () => KOSONG)
  return { warung, sembunyi }
}

export function useMerekSembunyi(barangId) {
  const warung = kunciWarung(sesiStore.ambil())
  const kunci = kunciMerek(warung, barangId)
  const sembunyi = useSyncExternalStore(langganan, () => ambilStabil(kunci), () => KOSONG)
  return { warung, sembunyi }
}
