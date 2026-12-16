import { Suspense, lazy, useState } from 'react'
import TandaS from '../landing/TandaS.jsx'
import MicFallback from '../../three/MicFallback.jsx'
import BatasGalat from '../../lib/BatasGalat.jsx'
import { bisaGL, modeRingan } from '../../lib/gerak.js'
import { Tautan } from '../../lib/router.jsx'

const HeroMic = lazy(() => import('../../three/HeroMic.jsx'))

export function Logo() {
  return (
    <Tautan ke="/" className="akun-logo" aria-label="Sowara, ke awal halaman">
      <TandaS />
      Sowara
    </Tautan>
  )
}

export default function TataAkun({ judul = 'Cukup bicara, biar kami yang catat.', children }) {
  const [pakai3D] = useState(
    () => !modeRingan() && bisaGL() && window.matchMedia('(min-width: 1024px)').matches,
  )
  const [micSiap, setMicSiap] = useState(false)

  return (
    <main className="akun">
      <div className="akun-kiri">
        <Logo />
        <div className="akun-panggung">
          <p className="akun-judul">
            {judul.split(' ').map((kata, i) => (
              <span key={i}>{kata} </span>
            ))}
          </p>
          {micSiap ? null : (
            <div className="akun-mic-statis" aria-hidden="true">
              <MicFallback />
            </div>
          )}
          {pakai3D ? (
            <div className="akun-mic">
              <BatasGalat>
                <Suspense fallback={null}>
                  <HeroMic onSiap={() => setMicSiap(true)} />
                </Suspense>
              </BatasGalat>
            </div>
          ) : null}
        </div>
        <p className="akun-ket">Sebut barang yang terjual atau masuk, Sowara yang menuliskannya.</p>
      </div>
      <div className="akun-kanan">{children}</div>
    </main>
  )
}
