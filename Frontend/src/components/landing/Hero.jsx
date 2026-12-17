import { useEffect, useState } from 'react'
import TombolCoba from './TombolCoba.jsx'
import MicFallback from '../../three/MicFallback.jsx'

const HURUF = [...'SOWARA']

export default function Hero({ ref, mic, fallbackMic = true, sematkan = false, lebar = false }) {
  const [tahap, setTahap] = useState(() => (sematkan && window.scrollY === 0 ? 'sembunyi' : 'penuh'))

  useEffect(() => {
    if (tahap !== 'sembunyi') return undefined
    const periksa = () => {
      if (window.scrollY > 0) setTahap(window.scrollY > window.innerHeight / 2 ? 'penuh' : 'animasi')
    }
    window.addEventListener('scroll', periksa, { passive: true })
    return () => window.removeEventListener('scroll', periksa)
  }, [tahap])

  const sempit = sematkan && !lebar

  return (
    <div ref={ref} className={`lapis lapis-1 ${sempit ? '-mt-(--nav) h-[180svh]' : ''}`}>
      <section
        className={`lembar gelap isolate overflow-hidden ${sempit ? 'sticky top-0 h-svh' : 'relative'}`}
        data-tahap={tahap}
        onFocus={() => setTahap((t) => (t === 'sembunyi' ? 'penuh' : t))}
        aria-labelledby="judul-hero"
      >
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <picture>
            <source media="(min-width: 768px)" srcSet="/assets/hero-warung-desktop.webp" />
            <img className="h-full w-full scale-105 object-cover blur-[2px]" src="/assets/hero-warung-mobile.webp" alt="" fetchPriority="high" />
          </picture>
          <div className="hero-gelap absolute inset-0" />
        </div>
        <div className={`mx-auto flex max-w-[1440px] flex-col justify-between px-4 md:px-8 desk:px-[5%] ${sempit ? 'h-full gap-4 pt-[calc(var(--nav)+1rem)] pb-6' : 'min-h-[calc(100svh-var(--nav))] gap-8 py-6 desk:min-h-(--tinggi) desk:gap-4 desk:pt-4 desk:pb-6'}`}>
          <div className="muncul size-16 rounded-tl-2xl border-t-4 border-l-4 border-pink md:size-24 desk:size-[min(7.75rem,11svh)]" aria-hidden="true" />
          <div className="relative text-center text-[20.4vw] leading-none md:text-[min(19.8vw,36svh,17.8rem)]">
            <h1 id="judul-hero" className="overflow-y-clip text-[1em] leading-none font-extrabold tracking-[-0.02em] whitespace-nowrap text-white" aria-label="SOWARA">
              {HURUF.map((huruf, i) => (
                <span key={i} className="huruf inline-block" style={{ '--i': i }} aria-hidden="true">
                  {huruf}
                </span>
              ))}
            </h1>
            {fallbackMic ? (
              <div className="muncul pointer-events-none absolute top-[-0.38em] left-[52.6%] h-[1.9em] w-[0.76em] -translate-x-1/2" aria-hidden="true">
                <MicFallback />
              </div>
            ) : null}
            <div className="muncul pointer-events-none absolute top-[-0.73em] left-[52.6%] h-[2.74em] w-[2.4em] max-w-full -translate-x-1/2">{mic}</div>
          </div>
          <div className="grid">
            <p className="petunjuk pointer-events-none col-start-1 row-start-1 self-end justify-self-center text-base font-bold text-light" aria-hidden="true">
              Gulir
            </p>
            <div className="muncul col-start-1 row-start-1 flex items-end justify-between gap-6 pt-[8vw] md:pt-0">
              <div className="flex w-full flex-col items-start gap-5 md:w-auto">
                <p className="max-w-[15em] text-[clamp(1.5rem,2.6vw,2.5rem)] leading-tight font-bold text-light">
                  Catat stok dan penjualan warung cukup dengan bicara.
                </p>
                <div className="muncul muncul-akhir w-full md:w-auto">
                  <TombolCoba className="w-full md:w-auto" />
                </div>
              </div>
              <div className="hidden size-24 shrink-0 rounded-br-2xl border-r-4 border-b-4 border-cream md:block desk:size-[min(7.75rem,11svh)]" aria-hidden="true" />
            </div>
          </div>
          <div className="muncul size-16 self-end rounded-br-2xl border-r-4 border-b-4 border-cream md:hidden" aria-hidden="true" />
        </div>
      </section>
    </div>
  )
}
