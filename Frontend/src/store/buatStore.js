import { useSyncExternalStore } from 'react'

const PREFIKS = 'sowara.v1.'

let gagalTulis = false

export function adaGagalTulis() {
  return gagalTulis
}

export function setelGagalTulis(nilai) {
  gagalTulis = nilai
}

export function buatStore(nama, awal) {
  const kunci = PREFIKS + nama
  const pendengar = new Set()
  let mentah
  let cache

  function baca() {
    let teks = null
    try {
      teks = window.localStorage.getItem(kunci)
    } catch {
      teks = null
    }
    if (teks === mentah && cache !== undefined) return cache
    mentah = teks
    try {
      cache = teks === null ? awal : JSON.parse(teks)
    } catch {
      cache = awal
    }
    return cache
  }

  function tulis(nilai) {
    const teks = JSON.stringify(nilai)
    try {
      window.localStorage.setItem(kunci, teks)
    } catch {
      gagalTulis = true
      mentah = teks
      cache = nilai
    }
    mentah = teks
    cache = nilai
    pendengar.forEach((fn) => fn())
  }

  function langganan(fn) {
    pendengar.add(fn)
    const dariTab = (event) => {
      if (event.key === kunci || event.key === null) fn()
    }
    window.addEventListener('storage', dariTab)
    return () => {
      pendengar.delete(fn)
      window.removeEventListener('storage', dariTab)
    }
  }

  return {
    ambil: baca,
    atur: tulis,
    ubah: (fn) => tulis(fn(baca())),
    langganan,
    awal,
  }
}

export function useStore(store) {
  return useSyncExternalStore(store.langganan, store.ambil, () => store.awal)
}
