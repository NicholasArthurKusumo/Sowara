import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, SoftShadows, useGLTF } from '@react-three/drei'
import MicModel, { URL_MIC } from './MicModel.jsx'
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
      <spotLight
        ref={kunci}
        castShadow
        intensity={420}
        angle={0.42}
        penumbra={1}
        distance={16}
        decay={2}
        color="#FFE3B0"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-camera-near={1}
        shadow-camera-far={14}
      />
      <directionalLight position={[3, 1.6, 1.5]} intensity={0.55} color="#CFE8DA" />
      <directionalLight position={[0.5, 2.2, -3]} intensity={1.4} color="#FFD58A" />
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
        frameloop={diam ? 'demand' : terlihat ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: FOV, position: [0, 0, JARAK], near: 0.1, far: 30 }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <Environment frames={1} resolution={256} environmentIntensity={0.9}>
          <Lightformer form="rect" intensity={4} position={[-4, 4, 3]} scale={[5, 4, 1]} color="#FFE3B0" />
          <Lightformer form="rect" intensity={1.6} position={[4, 2, 2]} scale={[4, 3, 1]} color="#DDEBE3" />
          <Lightformer form="rect" intensity={2.2} position={[0, 3, -4]} scale={[6, 2, 1]} color="#FFD58A" />
        </Environment>
        <Adegan diam={diam} onSiap={onSiap} onLambat={() => setLambat(true)} />
      </Canvas>
    </div>
  )
}
