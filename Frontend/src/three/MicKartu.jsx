import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import MicModel from './MicModel.jsx'
import Pencahayaan from './Pencahayaan.jsx'

const DURASI = 0.9
const MIRING = (-8 * Math.PI) / 180
const YAW_AWAL = -0.25

function Adegan({ langkah, onSiap }) {
  const lebar = useThree((s) => s.viewport.width)
  const tinggi = useThree((s) => s.viewport.height)
  const gerakan = useRef({ dari: YAW_AWAL, ke: YAW_AWAL, t: 1 })
  const sudah = useRef(false)
  const [yaw, setYaw] = useState(YAW_AWAL)
  const skala = Math.min(lebar / 0.62, tinggi / 1.12)

  useFrame((_, delta) => {
    const g = gerakan.current
    const tujuan = YAW_AWAL + (langkah * 2 * Math.PI) / 3
    if (g.ke !== tujuan) {
      g.dari = yaw
      g.ke = tujuan
      g.t = 0
    }
    if (g.t < 1) {
      g.t = Math.min(1, g.t + Math.min(delta, 0.05) / DURASI)
      const halus = g.t < 0.5 ? 4 * g.t ** 3 : 1 - (-2 * g.t + 2) ** 3 / 2
      setYaw(g.dari + (g.ke - g.dari) * halus)
    }
    if (!sudah.current) {
      sudah.current = true
      onSiap?.()
    }
  })

  return (
    <>
      <Pencahayaan />
      <group scale={skala} rotation={[0, 0, MIRING]}>
        <group position={[0, -0.5, 0]}>
          <MicModel yaw={yaw} />
        </group>
      </group>
    </>
  )
}

export default function MicKartu({ langkah = 0, onSiap }) {
  const pembungkus = useRef(null)
  const [terlihat, setTerlihat] = useState(false)

  useEffect(() => {
    const pengamat = new IntersectionObserver(([e]) => setTerlihat(e.isIntersecting))
    pengamat.observe(pembungkus.current)
    return () => pengamat.disconnect()
  }, [])

  return (
    <div className="hero-3d" ref={pembungkus} role="img" aria-label="Ilustrasi tiga dimensi mikrofon Sowara">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={terlihat ? 'always' : 'never'}
        resize={{ offsetSize: true }}
        gl={{ alpha: true, antialias: true }}
        camera={{ fov: 28, position: [0, 0, 3], near: 0.1, far: 30 }}
      >
        <Adegan langkah={langkah} onSiap={onSiap} />
      </Canvas>
    </div>
  )
}
