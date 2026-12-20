import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { SoftShadows, useGLTF } from '@react-three/drei'
import MicModel, { URL_MIC } from './MicModel.jsx'
import Pencahayaan from './Pencahayaan.jsx'
import { bisaHover, gerak, kurangiGerak } from '../lib/gerak.js'

export const MIC_TINGGI = 0.64
export const MIC_DASAR_Y = 0.78
const FOV = 28
const MIRING = (16 * Math.PI) / 180
const JARAK = 1 / MIC_TINGGI / (2 * Math.tan((FOV * Math.PI) / 360))
const TINGGI_PANDANG = 1 / MIC_TINGGI
const DASAR_Y = (1 - 2 * MIC_DASAR_Y) * (TINGGI_PANDANG / 2)
const PERIODE = 14
const AYUN = (17 * Math.PI) / 180
const AZIMUT_AWAL = (-38 * Math.PI) / 180

useGLTF.preload(URL_MIC, false)

function Adegan({ diam, onSiap, onLambat }) {
  const hitung = useRef({ n: 0, jumlah: 0 })
  const kunci = useRef(null)
  const putar = useRef(null)
  const sudah = useRef(false)

  useFrame((state, delta) => {
    if (!diam && hitung.current.n < 90) {
      hitung.current.n += 1
      if (hitung.current.n > 10) hitung.current.jumlah += delta
      if (hitung.current.n === 90) {
        const rata = hitung.current.jumlah / 80
        if (rata > 1 / 24) {
          gerak.lambat = true
          onLambat?.()
        }
      }
    }
    const t = diam ? 0 : state.clock.elapsedTime
    const az = AZIMUT_AWAL + AYUN * Math.sin((2 * Math.PI * t) / PERIODE)
    if (kunci.current) {
      kunci.current.position.set(Math.sin(az) * 3.0, 4.4, Math.cos(az) * 3.0)
    }
    if (putar.current) {
      const yaw = -0.25 + 0.6 * gerak.progres + (diam ? 0 : gerak.px * 0.08)
      const pitch = diam ? 0 : gerak.py * 0.08
      putar.current.rotation.y += (yaw - putar.current.rotation.y) * 0.14
      putar.current.rotation.x += (pitch - putar.current.rotation.x) * 0.14
    }
    if (!sudah.current) {
      sudah.current = true
      onSiap?.()
    }
  })

  return (
    <group position={[0, DASAR_Y, 0]} rotation={[MIRING, 0, 0]}>
      <Pencahayaan kunciRef={kunci} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <shadowMaterial transparent opacity={0.62} color="#020E09" />
      </mesh>
      <group ref={putar}>
        <MicModel />
      </group>
    </group>
  )
}

export default function HeroMic({ onSiap }) {
  const pembungkus = useRef(null)
  const [terlihat, setTerlihat] = useState(true)
  const [diamAwal] = useState(() => kurangiGerak())
  const [lambat, setLambat] = useState(false)
  const diam = diamAwal || lambat

  useEffect(() => {
    const el = pembungkus.current
    if (!el) return undefined
    const pengamat = new IntersectionObserver(([e]) => setTerlihat(e.isIntersecting))
    pengamat.observe(el)
    return () => pengamat.disconnect()
  }, [])

  useEffect(() => {
    if (diam || !bisaHover()) return undefined
    const gerakKursor = (e) => {
      gerak.px = (e.clientX / window.innerWidth) * 2 - 1
      gerak.py = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', gerakKursor, { passive: true })
    return () => window.removeEventListener('pointermove', gerakKursor)
  }, [diam])

  return (
    <div className="hero-3d" ref={pembungkus} role="img" aria-label="Ilustrasi tiga dimensi mikrofon Sowara">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        resize={{ offsetSize: true }}
        frameloop={diam ? 'demand' : terlihat ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: FOV, position: [0, 0, JARAK], near: 0.1, far: 30 }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <Adegan diam={diam} onSiap={onSiap} onLambat={() => setLambat(true)} />
      </Canvas>
    </div>
  )
}
