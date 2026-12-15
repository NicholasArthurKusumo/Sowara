import { useSyncExternalStore } from 'react'

let saatIni = null
let pewaktu = null
const pendengar = new Set()

function sebar() {
  pendengar.forEach((fn) => fn())
}

export function tampilkan({ nada = 'emas', ikon = 'centang', judul, isi, aksi, durasi }) {
  clearTimeout(pewaktu)
  saatIni = { id: Date.now() + Math.random(), nada, ikon, judul, isi, aksi }
  sebar()
  pewaktu = setTimeout(tutup, durasi)
}

export function tutup() {
  clearTimeout(pewaktu)
  saatIni = null
  sebar()
}

export function useNotifikasi() {
  return useSyncExternalStore(
    (fn) => {
      pendengar.add(fn)
      return () => pendengar.delete(fn)
    },
    () => saatIni,
    () => null,
  )
}
