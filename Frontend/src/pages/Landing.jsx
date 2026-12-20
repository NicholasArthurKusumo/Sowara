import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import Navbar from '../components/landing/Navbar.jsx'
import Hero from '../components/landing/Hero.jsx'
import CaraKerja from '../components/landing/CaraKerja.jsx'
import KenapaSowara from '../components/landing/KenapaSowara.jsx'
import Ajakan from '../components/landing/Ajakan.jsx'
import Kaki from '../components/landing/Kaki.jsx'
import Sapuan from '../components/landing/Sapuan.jsx'
import BatasGalat from '../lib/BatasGalat.jsx'
import LenisAkar from '../lib/LenisAkar.jsx'
import { bisaGL, kurangiGerak, modeRingan } from '../lib/gerak.js'
import { useMedia } from '../lib/gulir.js'
import useEfekLanding from '../lib/useEfekLanding.js'

const HeroMic = lazy(() => import('../three/HeroMic.jsx'))

export default function Landing() {
  const [pakai3D] = useState(() => !modeRingan() && bisaGL())
  const [muat, setMuat] = useState(false)
  const [micSiap, setMicSiap] = useState(false)
  const [gerakAktif] = useState(() => !kurangiGerak() && !modeRingan())
  const [sematkan] = useState(() => gerakAktif && !window.matchMedia('(max-height: 599px)').matches)
  const heroRef = useRef(null)
  const akarRef = useRef(null)
  const lebar = useMedia('(min-width: 64rem) and (min-height: 600px)')
  const sempit = !useMedia('(min-width: 64rem)')
  const { lapis, tumpuk, jumlahKartu } = useEfekLanding(akarRef, gerakAktif, lebar, sempit)

  const fokus = (e) => {
    const bungkus = e.target.closest('.lapis')
    const tutup = Number(bungkus?.querySelector('.lembar')?.style.getPropertyValue('--tutup') ?? 0)
    if (lapis && tutup > 0) bungkus.scrollIntoView()
  }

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

  return (
    <div className="landing" ref={akarRef} data-gerak={gerakAktif ? '' : undefined} data-lapis={lapis ? '' : undefined} data-tumpuk={tumpuk ? '' : undefined}>
      {gerakAktif ? <LenisAkar tinggiHero={() => heroRef.current?.offsetHeight ?? 0} /> : null}
      <a className="lewati" href="#konten">
        Lewati ke konten
      </a>
      <Navbar />
      {lapis ? <Sapuan /> : null}
      <main id="konten" onFocus={fokus}>
        <Hero
          ref={heroRef}
          sematkan={sematkan}
          lebar={lebar}
          fallbackMic={!micSiap}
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
        <CaraKerja lapis={lapis} jumlah={jumlahKartu} pakai3D={pakai3D && lebar} />
        <KenapaSowara gerak={gerakAktif} lapis={lapis} sempit={sempit} />
        <Ajakan gerak={gerakAktif} />
      </main>
      <Kaki />
    </div>
  )
}
