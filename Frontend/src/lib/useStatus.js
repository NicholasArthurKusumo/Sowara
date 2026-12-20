import { useLayoutEffect, useSyncExternalStore } from 'react'
import { DURASI_KONFIRMASI, onlineSekarang } from './status.js'
import { STAGGER, indeksStagger } from './gerak.js'

export const STAGGER_MAKS = 6

export function indeksJeda(i) {
  return Math.min(Math.max(i, 0), STAGGER_MAKS)
}

function langgananOnline(fn) {
  window.addEventListener('online', fn)
  window.addEventListener('offline', fn)
  return () => {
    window.removeEventListener('online', fn)
    window.removeEventListener('offline', fn)
  }
}

export function useOnline() {
  return useSyncExternalStore(langgananOnline, () => onlineSekarang(), () => true)
}

let pesanAktif = ''
let jedaPesan = null
const pendengarPesan = new Set()

function kabarkan() {
  pendengarPesan.forEach((fn) => fn())
}

export function umumkan(teks, durasi = DURASI_KONFIRMASI) {
  clearTimeout(jedaPesan)
  pesanAktif = teks
  kabarkan()
  jedaPesan = setTimeout(() => {
    pesanAktif = ''
    kabarkan()
  }, durasi)
}

export function usePengumuman() {
  return useSyncExternalStore(
    (fn) => {
      pendengarPesan.add(fn)
      return () => pendengarPesan.delete(fn)
    },
    () => pesanAktif,
    () => '',
  )
}

export function useStagger(ref, selektor, varian = 'auth', pemicu = null) {
  useLayoutEffect(() => {
    const akar = ref.current
    if (!akar) return
    akar.querySelectorAll(selektor).forEach((el, i) => {
      if (varian === 'layar') {
        if (i >= STAGGER.maksElemen) return
        el.style.setProperty('--i', String(indeksStagger(i)))
        el.setAttribute('data-stagger', '')
        return
      }
      el.style.setProperty('--i', String(indeksJeda(i)))
      el.setAttribute('data-masuk', '')
    })
  }, [ref, selektor, varian, pemicu])
}
