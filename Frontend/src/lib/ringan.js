import { pengaturanStore } from '../store/index.js'

export function deteksiOtomatis() {
  const memori = navigator.deviceMemory
  const hemat = navigator.connection?.saveData === true
  const transparan = window.matchMedia?.(
    '(prefers-reduced-transparency: reduce)',
  ).matches
  return (typeof memori === 'number' && memori <= 4) || hemat || Boolean(transparan)
}

export function dipaksaUrl() {
  return new URLSearchParams(window.location.search).get('ringan') === '1'
}

export function tentukanRingan({ efek, paksa, otomatis }) {
  if (paksa) return true
  if (efek === 'ringan') return true
  if (efek === 'penuh') return false
  return Boolean(otomatis)
}

export function ringanUntuk(efek) {
  return tentukanRingan({ efek, paksa: dipaksaUrl(), otomatis: deteksiOtomatis() })
}

export function refraksiUntuk(efek) {
  const chromium = navigator.userAgentData?.brands?.some(
    (b) => b.brand === 'Chromium',
  )
  return Boolean(chromium) && !ringanUntuk(efek)
}

export function terapkanRingan() {
  const efek = pengaturanStore.ambil().efek
  const html = document.documentElement
  if (ringanUntuk(efek)) html.setAttribute('data-ringan', '')
  else html.removeAttribute('data-ringan')
  if (refraksiUntuk(efek)) html.setAttribute('data-refraksi', '')
  else html.removeAttribute('data-refraksi')
}

export function gerakDikurangi() {
  return (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.hasAttribute('data-ringan')
  )
}
