import { useSyncExternalStore } from 'react'

const PERUBAHAN = 'sowara:rute'

function langganan(panggil) {
  window.addEventListener('popstate', panggil)
  window.addEventListener(PERUBAHAN, panggil)
  return () => {
    window.removeEventListener('popstate', panggil)
    window.removeEventListener(PERUBAHAN, panggil)
  }
}

function ambil() {
  return window.location.pathname
}

export function useRute() {
  return useSyncExternalStore(langganan, ambil, () => '/')
}

export function useKueri() {
  return useSyncExternalStore(langganan, () => window.location.search, () => '')
}

export function pindah(tujuan, { ganti = false, tanpa = [] } = {}) {
  const url = new URL(tujuan, window.location.href)
  const bawaan = new URLSearchParams(window.location.search)
  const baru = new URLSearchParams(url.search)
  for (const kunci of ['contoh', 'ringan', 'state']) {
    if (bawaan.has(kunci) && !baru.has(kunci) && !tanpa.includes(kunci)) baru.set(kunci, bawaan.get(kunci))
  }
  const query = baru.toString()
  const lengkap = `${url.pathname}${query ? `?${query}` : ''}${url.hash}`
  if (ganti) window.history.replaceState(null, '', lengkap)
  else window.history.pushState(null, '', lengkap)
  window.dispatchEvent(new Event(PERUBAHAN))
  window.scrollTo(0, 0)
}

export function Tautan({ ke, onClick, children, ...sisa }) {
  return (
    <a
      href={ke}
      onClick={(event) => {
        onClick?.(event)
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        pindah(ke)
      }}
      {...sisa}
    >
      {children}
    </a>
  )
}
