import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import Hero from '../components/landing/Hero.jsx'
import CaraKerja from '../components/landing/CaraKerja.jsx'
import KenapaSowara from '../components/landing/KenapaSowara.jsx'
import Ajakan from '../components/landing/Ajakan.jsx'
import Kaki from '../components/landing/Kaki.jsx'
import Dock from '../components/layout/Dock.jsx'
import BatasGalat from '../lib/BatasGalat.jsx'
import LenisAkar from '../lib/LenisAkar.jsx'
import { bisaGL, kurangiGerak, modeRingan } from '../lib/gerak.js'

const HeroMic = lazy(() => import('../three/HeroMic.jsx'))
const LatarBlur = lazy(() => import('../three/LatarBlur.jsx'))

export default function Landing() {
  const [pakai3D] = useState(() => !modeRingan() && bisaGL())
  const [pakaiFilter] = useState(() => !modeRingan() && !bisaGL() && !kurangiGerak())
  const [gerakAktif] = useState(() => !kurangiGerak())
  const [muat, setMuat] = useState(false)
  const [micSiap, setMicSiap] = useState(false)
  const [latarSiap, setLatarSiap] = useState(false)
  const heroRef = useRef(null)

  useEffect(() => {
    if (!pakai3D) return undefined
    const mulai = () => setMuat(true)
    if (document.readyState === 'complete') {
      const id = window.setTimeout(mulai, 0)
      return () => window.clearTimeout(id)
    }
    window.addEventListener('load', mulai, { once: true })
    return () => window.removeEventListener('load', mulai)
  }, [pakai3D])

  const urlLatar = window.matchMedia('(min-width: 768px)').matches
    ? '/assets/hero-warung-desktop.webp'
    : '/assets/hero-warung-mobile.webp'

  return (
    <div className="landing" ref={heroRef}>
      {gerakAktif ? (
        <LenisAkar tinggiHero={() => heroRef.current?.querySelector('.hero')?.offsetHeight ?? 0} />
      ) : null}
      <a className="lewati" href="#konten">
        Lewati ke konten
      </a>
      <main id="konten">
        <Hero
          fallbackMic={!micSiap}
          fotoSembunyi={latarSiap}
          filterLatar={pakaiFilter}
          latar={
            muat ? (
              <BatasGalat>
                <Suspense fallback={null}>
                  <LatarBlur url={urlLatar} onSiap={() => setLatarSiap(true)} />
                </Suspense>
              </BatasGalat>
            ) : null
          }
          mic={
            muat ? (
              <BatasGalat>
                <Suspense fallback={null}>
                  <HeroMic onSiap={() => setMicSiap(true)} />
                </Suspense>
              </BatasGalat>
            ) : null
          }
        />
        <CaraKerja aktif={0} />
        <KenapaSowara />
        <Ajakan />
      </main>
      <Kaki />
      <Dock />
    </div>
  )
}
