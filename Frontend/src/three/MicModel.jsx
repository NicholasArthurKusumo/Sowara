import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

export const URL_MIC = '/assets/mic.min.glb'

const HITAM = new THREE.MeshStandardMaterial({ color: '#17181A', metalness: 0.4, roughness: 0.45 })
const PERAK = new THREE.MeshStandardMaterial({ color: '#C9CED3', metalness: 0.95, roughness: 0.28 })
const KROM = new THREE.MeshStandardMaterial({ color: '#3A3F44', metalness: 0.95, roughness: 0.25 })

function pisahkanTrim(asal) {
  const geometri = asal.clone()
  const posisi = geometri.attributes.position
  const indeks = Array.from(geometri.index.array)
  const induk = []
  const nomor = new Map()
  const titik = Array.from({ length: posisi.count }, (_, i) => {
    const kunci = `${posisi.getX(i)},${posisi.getY(i)},${posisi.getZ(i)}`
    if (!nomor.has(kunci)) {
      nomor.set(kunci, induk.length)
      induk.push(induk.length)
    }
    return nomor.get(kunci)
  })
  const akar = (i) => {
    while (induk[i] !== i) {
      induk[i] = induk[induk[i]]
      i = induk[i]
    }
    return i
  }
  for (let i = 0; i < indeks.length; i += 3) {
    const a = akar(titik[indeks[i]])
    induk[akar(titik[indeks[i + 1]])] = a
    induk[akar(titik[indeks[i + 2]])] = a
  }
  const bagian = new Map()
  for (let i = 0; i < indeks.length; i += 3) {
    const r = akar(titik[indeks[i]])
    if (!bagian.has(r)) bagian.set(r, { segitiga: [], kotak: new THREE.Box3() })
    const b = bagian.get(r)
    for (let k = 0; k < 3; k += 1) {
      const v = indeks[i + k]
      b.segitiga.push(v)
      b.kotak.expandByPoint(new THREE.Vector3(posisi.getX(v), posisi.getY(v), posisi.getZ(v)))
    }
  }
  const semua = [...bagian.values()].map((b) => ({ ...b, ukuran: b.kotak.getSize(new THREE.Vector3()) }))
  const kepala = semua.reduce((a, b) => (b.ukuran.z > a.ukuran.z ? b : a))
  const alas = semua.reduce((a, b) => (b.ukuran.x > a.ukuran.x ? b : a))
  const urutan = []
  geometri.clearGroups()
  semua.forEach((b) => {
    geometri.addGroup(urutan.length, b.segitiga.length, b === kepala ? 1 : b === alas ? 0 : 2)
    urutan.push(...b.segitiga)
  })
  geometri.setIndex(urutan)
  return geometri
}

function siapkan(scene) {
  const klon = scene.clone(true)
  klon.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = false
      o.frustumCulled = false
      if (o.name.startsWith('base_trim')) {
        o.geometry = pisahkanTrim(o.geometry)
        o.material = [HITAM, PERAK, KROM]
      } else {
        o.material = o.name.startsWith('grille_neck') ? KROM : HITAM
      }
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
          <meshBasicMaterial color="#D4D4D4" transparent opacity={1 - fase} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  )
}
