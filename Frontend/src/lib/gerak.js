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
  jeda: 60,
  durasi: 360,
  naik: 12,
  maksElemen: 8,
  totalMaks: 600,
}

export const TRANSISI = {
  halamanDurasi: 280,
  halamanNaik: 16,
  scrimMasuk: 160,
  panelMasuk: 220,
  panelNaik: 12,
  keluar: 140,
}

export function indeksStagger(i) {
  const maks = Math.floor((STAGGER.totalMaks - STAGGER.durasi) / STAGGER.jeda)
  return Math.min(Math.max(i, 0), maks)
}

export function bolehGerak() {
  return !modeRingan() && !kurangiGerak()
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
