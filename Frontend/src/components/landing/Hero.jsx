import { useEffect, useRef } from 'react'
import MicFallback from '../../three/MicFallback.jsx'

const KATA = ['Cukup', 'bicara,', 'biar', 'kami', 'yang', 'catat.']

function FilterLatar() {
  const blur = useRef(null)

  useEffect(() => {
    let terakhir = window.scrollY
    let kec = 0
    let bingkai = 0
    const langkah = () => {
      const sekarang = window.scrollY
      kec += (Math.abs(sekarang - terakhir) - kec) * 0.2
      terakhir = sekarang
      const nilai = Math.min(kec * 0.25, 10)
      if (blur.current) blur.current.setAttribute('stdDeviation', `0 ${nilai.toFixed(2)}`)
      bingkai = nilai > 0.05 ? requestAnimationFrame(langkah) : 0
    }
    const mulai = () => {
      if (!bingkai) bingkai = requestAnimationFrame(langkah)
    }
    window.addEventListener('scroll', mulai, { passive: true })
    return () => {
      window.removeEventListener('scroll', mulai)
      cancelAnimationFrame(bingkai)
    }
  }, [])

  return (
    <svg className="sr-saja" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="latar-blur" x="0" y="-5%" width="100%" height="110%">
        <feGaussianBlur ref={blur} stdDeviation="0 0" />
      </filter>
    </svg>
  )
}

export default function Hero({ latar, mic, fallbackMic = true, fotoSembunyi = false, filterLatar = false }) {
  return (
    <header className="hero">
      <div className="hero-foto" aria-hidden="true">
        {filterLatar ? <FilterLatar /> : null}
        <picture hidden={fotoSembunyi} className={filterLatar ? 'foto-filter' : undefined}>
          <source media="(min-width: 768px)" srcSet="/assets/hero-warung-desktop.webp" />
          <img src="/assets/hero-warung-mobile.webp" alt="" fetchPriority="high" />
        </picture>
        {latar}
      </div>
      <h1 className="hero-judul">
        {KATA.map((k) => (
          <span key={k} className="hero-kata">
            {k}
          </span>
        ))}
      </h1>
      {fallbackMic ? (
        <div className="hero-mic">
          <MicFallback />
        </div>
      ) : null}
      {mic}
    </header>
  )
}
