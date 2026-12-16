import { useEffect, useRef, useState } from 'react'
import { Tautan } from '../../lib/router.jsx'
import TandaS from '../landing/TandaS.jsx'
import { gerak } from '../../lib/gerak.js'
import RefraksiKaca from './RefraksiKaca.jsx'

const BAGIAN = ['cara-kerja', 'kenapa-sowara']

export default function Dock() {
  const ref = useRef(null)
  const [aktif, setAktif] = useState('')
  const chromium =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium'))
  const [ringan] = useState(() => document.documentElement.hasAttribute('data-ringan'))

  useEffect(() => {
    const elemen = BAGIAN.map((id) => document.getElementById(id)).filter(Boolean)
    if (elemen.length === 0) return undefined
    const pengamat = new IntersectionObserver(
      (entri) => {
        const terlihat = entri.filter((e) => e.isIntersecting)
        if (terlihat.length) setAktif(terlihat[0].target.id)
        else if (entri.length) setAktif((lama) => (entri.some((e) => e.target.id === lama) ? '' : lama))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    elemen.forEach((e) => pengamat.observe(e))
    return () => pengamat.disconnect()
  }, [])

  function ke(id) {
    return (event) => {
      if (gerak.lenis) {
        event.preventDefault()
        gerak.lenis.scrollTo(`#${id}`, { offset: 0, duration: 1.1 })
      }
    }
  }

  return (
    <>
      {chromium && !ringan ? <RefraksiKaca target={ref} id="dock-refraksi" /> : null}
      <nav className="dock" aria-label="Navigasi utama" ref={ref} data-refraksi={chromium && !ringan ? '' : undefined}>
        <Tautan ke="/" className="dock-logo" aria-label="Sowara, ke awal halaman">
          <TandaS />
        </Tautan>
        <a
          href="#cara-kerja"
          className="dock-tautan dock-sembunyi"
          aria-current={aktif === 'cara-kerja' ? 'location' : undefined}
          onClick={ke('cara-kerja')}
        >
          Cara kerja
        </a>
        <a
          href="#kenapa-sowara"
          className="dock-tautan dock-sembunyi"
          aria-current={aktif === 'kenapa-sowara' ? 'location' : undefined}
          onClick={ke('kenapa-sowara')}
        >
          Kenapa Sowara
        </a>
        <Tautan ke="/masuk" className="tombol tombol-sekunder">
          Masuk
        </Tautan>
        <Tautan ke="/coba" className="tombol tombol-primer">
          Coba Sowara
        </Tautan>
      </nav>
    </>
  )
}
