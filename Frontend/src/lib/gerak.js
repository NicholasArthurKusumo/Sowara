export const gerak = {
  progres: 0,
  lenis: null,
  px: 0,
  py: 0,
  lambat: false,
}

export function kecepatanScroll() {
  return gerak.lenis ? gerak.lenis.velocity : 0
}

export function bisaGL() {
  try {
    const kanvas = document.createElement('canvas')
    return Boolean(kanvas.getContext('webgl2') || kanvas.getContext('webgl'))
  } catch {
    return false
  }
}

export function modeRingan() {
  return document.documentElement.hasAttribute('data-ringan')
}

export function kurangiGerak() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function bisaHover() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

export const STAGGER = {
  jeda: 24,
  durasi: 220,
  naik: 8,
  maksElemen: 12,
  totalMaks: 500,
}

export const TRANSISI = {
  halamanDurasi: 320,
  halamanNaik: 8,
  scrimMasuk: 160,
  panelMasuk: 220,
  panelNaik: 12,
  keluar: 140,
}

export function indeksStagger(i) {
  return Math.min(Math.max(i, 0), STAGGER.maksElemen - 1)
}

export function bolehGerak() {
  return !modeRingan() && !kurangiGerak()
}

export function terapkanGerak() {
  const html = document.documentElement
  if (bolehGerak()) html.setAttribute('data-animasi', '')
  else html.removeAttribute('data-animasi')
}

export const DURASI_GULIR = 400

export function nilaiAntara(dari, ke, t) {
  if (t >= 1) return ke
  const maju = 1 - (1 - Math.max(t, 0)) ** 3
  const nilai = dari + (ke - dari) * maju
  return Number.isInteger(dari) && Number.isInteger(ke) ? Math.round(nilai) : nilai
}

export function tutupDialogBergerak(el, sesudah) {
  if (!el || !el.open || el.hasAttribute('data-menutup') || !bolehGerak()) {
    sesudah()
    return
  }
  el.setAttribute('data-menutup', '')
  let selesai = false
  const akhir = () => {
    if (selesai) return
    selesai = true
    el.removeAttribute('data-menutup')
    sesudah()
  }
  el.addEventListener(
    'animationend',
    (event) => {
      if (event.target === el) akhir()
    },
    { once: true },
  )
  setTimeout(akhir, TRANSISI.keluar + 80)
}
