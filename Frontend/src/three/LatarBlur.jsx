import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { bisaHover, gerak, kecepatanScroll, kurangiGerak } from '../lib/gerak.js'

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const FRAGMENT = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uImg;
uniform vec2 uGeser;
uniform float uSkala;
uniform vec2 uArah;
uniform float uPanjang;
varying vec2 vUv;

vec2 cover(vec2 uv) {
  float a = uRes.x / uRes.y;
  float b = uImg.x / uImg.y;
  vec2 s = a > b ? vec2(1.0, b / a) : vec2(a / b, 1.0);
  vec2 c = (uv - 0.5) * s / uSkala + 0.5 + uGeser;
  return c;
}

void main() {
  vec4 c;
  if (uPanjang < 0.0002) {
    c = texture2D(uTex, clamp(cover(vUv), 0.0, 1.0));
  } else {
    vec4 acc = vec4(0.0);
    float total = 0.0;
    for (int i = 0; i < 14; i++) {
      float t = (float(i) / 13.0) - 0.5;
      float w = exp(-t * t * 8.0);
      vec2 uv = vUv + uArah * uPanjang * t;
      acc += texture2D(uTex, clamp(cover(uv), 0.0, 1.0)) * w;
      total += w;
    }
    c = acc / total;
  }
  gl_FragColor = linearToOutputTexel(c);
}
`

const INTRO_TOTAL = 1.6
const INTRO_TAU = 0.55

function Bidang({ url, onSiap, diam }) {
  const tekstur = useTexture(url)
  const { size, invalidate, gl } = useThree()
  const kecepatan = useRef(new THREE.Vector2(0, 0))
  const pointer = useRef({ x: 0, vx: 0 })
  const sudah = useRef(false)
  const awal = useRef(null)

  const bahan = useMemo(() => {
    tekstur.colorSpace = THREE.SRGBColorSpace
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uTex: { value: tekstur },
        uRes: { value: new THREE.Vector2(1, 1) },
        uImg: { value: new THREE.Vector2(tekstur.image.width, tekstur.image.height) },
        uGeser: { value: new THREE.Vector2(0, 0) },
        uSkala: { value: 1 },
        uArah: { value: new THREE.Vector2(0, 1) },
        uPanjang: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    })
  }, [tekstur])

  useEffect(() => {
    if (diam || !bisaHover()) return undefined
    const gerakKursor = (e) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.vx = x - pointer.current.x
      pointer.current.x = x
      invalidate()
    }
    window.addEventListener('pointermove', gerakKursor, { passive: true })
    return () => window.removeEventListener('pointermove', gerakKursor)
  }, [diam, invalidate])

  useFrame((state, delta) => {
    if (awal.current === null) awal.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - awal.current
    const u = bahan.uniforms
    u.uRes.value.set(size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio())
    let sasaran = new THREE.Vector2(0, 0)
    let geserX = 0
    let skala = 1
    if (!diam && !gerak.lambat) {
      const intro = Math.max(0, 1 - t / INTRO_TOTAL)
      const dasar = intro > 0 ? 0.5 - 0.5 * Math.cos(Math.PI * intro) : 0
      geserX = 0.03 * dasar
      skala = 1 + 0.06 * dasar
      const vIntro = t < INTRO_TOTAL ? 900 * Math.exp(-t / INTRO_TAU) : 0
      sasaran = new THREE.Vector2(vIntro + pointer.current.vx * 4000, kecepatanScroll() * 60)
      geserX += pointer.current.x * 0.015
      pointer.current.vx *= Math.exp(-Math.min(delta, 0.25) / 0.05)
    }
    kecepatan.current.lerp(sasaran, 1 - Math.exp(-Math.min(delta, 0.25) / 0.06))
    const v = kecepatan.current
    const besar = v.length()
    const panjang = Math.min(Math.max(besar * 0.0009, 0), 0.06)
    u.uPanjang.value = panjang
    if (besar > 0.01) u.uArah.value.set(v.x / besar, -v.y / besar)
    u.uGeser.value.set(geserX, 0)
    u.uSkala.value = skala
    if (!sudah.current) {
      sudah.current = true
      onSiap?.()
    }
    if (besar > 0.05 || t < INTRO_TOTAL + 0.2 || Math.abs(pointer.current.vx) > 0.0005) invalidate()
  })

  return (
    <mesh frustumCulled={false} material={bahan}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

export default function LatarBlur({ url, onSiap }) {
  const diam = useMemo(() => kurangiGerak(), [])
  return (
    <div className="hero-latar" aria-hidden="true">
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ alpha: false, antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 1] }}
      >
        <Bidang url={url} onSiap={onSiap} diam={diam} />
      </Canvas>
    </div>
  )
}

