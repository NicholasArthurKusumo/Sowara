import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

export const URL_MIC = '/assets/mic.min.glb'

const EMAS = new THREE.Color('#E9B44C')
const GELAP = new THREE.Color('#1A1A14')
const KARET = new THREE.Color('#0A0A08')

function siapkan(scene) {
  const klon = scene.clone(true)
  const bahan = new Map()
  klon.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = false
      o.frustumCulled = false
      if (!bahan.has(o.material)) bahan.set(o.material, o.material.clone())
      o.material = bahan.get(o.material)
    }
  })
  const unik = [...bahan.values()]
  const terang = [...unik].sort(
    (a, b) => b.color.r + b.color.g + b.color.b - (a.color.r + a.color.g + a.color.b),
  )
  const gelap = [...unik].sort(
    (a, b) => a.color.r + a.color.g + a.color.b - (b.color.r + b.color.g + b.color.b),
  )
  terang.slice(0, 1).forEach((m) => {
    m.color.copy(EMAS)
    m.metalness = 1
    m.roughness = 0.26
  })
  gelap.slice(0, 1).forEach((m) => {
    m.color.copy(KARET)
    m.metalness = 0
    m.roughness = 0.7
  })
  unik
    .filter((m) => !terang.slice(0, 1).includes(m) && !gelap.slice(0, 1).includes(m))
    .forEach((m, i) => {
      if (i === 0) {
        m.color.copy(EMAS)
        m.metalness = 1
        m.roughness = 0.3
      } else {
        m.color.copy(GELAP)
        m.metalness = 0.6
        m.roughness = 0.4
      }
    })
  const pembungkus = new THREE.Group()
  klon.rotation.x = -Math.PI / 2
  pembungkus.add(klon)
  pembungkus.updateMatrixWorld(true)
  const kotak = new THREE.Box3().setFromObject(pembungkus)
  const ukuran = kotak.getSize(new THREE.Vector3())
  const pusat = kotak.getCenter(new THREE.Vector3())
  const skala = 1 / ukuran.y
  return { objek: pembungkus, skala, geser: [-pusat.x * skala, -kotak.min.y * skala, -pusat.z * skala] }
}

export default function MicModel({ time = 0, listening = false, yaw = 0, pitch = 0 }) {
  const { scene } = useGLTF(URL_MIC, false)
  const model = useMemo(() => siapkan(scene), [scene])
  const fase = (time * 0.8) % 1
  const cincin = 0.35 + fase * 0.9

  return (
    <group rotation={[pitch, yaw, 0]}>
      <group position={model.geser} scale={model.skala}>
        <primitive object={model.objek} />
      </group>
      {listening ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} scale={cincin}>
          <ringGeometry args={[0.98, 1, 64]} />
          <meshBasicMaterial color={EMAS} transparent opacity={1 - fase} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  )
}
