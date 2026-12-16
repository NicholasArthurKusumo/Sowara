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
