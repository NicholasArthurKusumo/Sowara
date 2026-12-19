import { kurangiGerak, modeRingan } from './gerak.js'

export function bolehGerak() {
  return !modeRingan() && !kurangiGerak()
}

export function barisBaru(sebelum, sesudah) {
  return [...sesudah].filter((id) => !sebelum.has(id))
}

export function persegiAwal(rect) {
  const sisi = Math.min(rect.width, rect.height)
  return {
    left: rect.left + (rect.width - sisi) / 2,
    top: rect.top + rect.height - sisi,
    width: sisi,
    height: sisi,
  }
}

export function hitungTerbang(dari, ke) {
  return {
    x: ke.left + ke.width / 2 - (dari.left + dari.width / 2),
    y: ke.top + ke.height / 2 - (dari.top + dari.height / 2),
    skala: ke.width / dari.width,
  }
}

export function dalamLayar(rect, lebar, tinggi) {
  return rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.top >= 0 && rect.right <= lebar && rect.bottom <= tinggi
}

export function terlihat(rect, lebar, tinggi) {
  return rect.width > 0 && rect.height > 0 && rect.top + rect.height > 0 && rect.top < tinggi && rect.left + rect.width > 0 && rect.left < lebar
}

export function terbangkan({ src, dari, ke, onSelesai }) {
  const klon = document.createElement('div')
  klon.setAttribute('aria-hidden', 'true')
  Object.assign(klon.style, {
    position: 'fixed',
    left: `${dari.left}px`,
    top: `${dari.top}px`,
    width: `${dari.width}px`,
    height: `${dari.height}px`,
    margin: '0',
    overflow: 'hidden',
    borderRadius: '40px',
    pointerEvents: 'none',
    zIndex: '9999',
    willChange: 'transform',
  })
  const gambar = document.createElement('img')
  gambar.alt = ''
  gambar.src = src
  Object.assign(gambar.style, { display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center bottom' })
  klon.append(gambar)
  document.body.append(klon)
  const { x, y, skala } = hitungTerbang(dari, ke)
  const gerak = klon.animate(
    [{ transform: 'translate(0px, 0px) scale(1)' }, { transform: `translate(${x}px, ${y}px) scale(${skala})` }],
    { duration: 560, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' },
  )
  gerak.onfinish = () => {
    klon.remove()
    onSelesai()
  }
  return () => {
    gerak.onfinish = null
    gerak.cancel()
    klon.remove()
  }
}
