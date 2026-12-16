import { useEffect } from 'react'
import { ReactLenis, useLenis } from 'lenis/react'
import 'lenis/dist/lenis.css'
import { gerak } from './gerak.js'

function Penyambung({ tinggiHero }) {
  const lenis = useLenis((l) => {
    const tinggi = tinggiHero()
    gerak.progres = tinggi > 0 ? Math.min(1, Math.max(0, l.scroll / tinggi)) : 0
  })
  useEffect(() => {
    gerak.lenis = lenis ?? null
    return () => {
      gerak.lenis = null
    }
  }, [lenis])
  return null
}

export default function LenisAkar({ tinggiHero }) {
  return (
    <>
      <ReactLenis root options={{ autoRaf: true, lerp: 0.1, smoothWheel: true }} />
      <Penyambung tinggiHero={tinggiHero} />
    </>
  )
}
