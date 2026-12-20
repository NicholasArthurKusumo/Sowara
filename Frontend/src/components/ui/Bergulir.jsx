import { useLayoutEffect, useRef, useState } from 'react'
import { formatAngka, formatRupiah } from '../../lib/format.js'
import { DURASI_GULIR, bolehGerak, nilaiAntara } from '../../lib/gerak.js'
import { teksUang } from '../../lib/transaksiAturan.js'

const terakhir = new Map()

export default function Bergulir({ nilai, kunci, format = formatAngka, diam = false, kosong = '–' }) {
  const [tampil, setTampil] = useState(null)
  const sekarang = useRef(null)
  const ada = nilai !== null && nilai !== undefined

  useLayoutEffect(() => {
    if (!ada) return undefined
    const dari = sekarang.current ?? terakhir.get(kunci) ?? 0
    terakhir.set(kunci, nilai)
    if (diam || !bolehGerak() || document.visibilityState !== 'visible' || dari === nilai) {
      sekarang.current = nilai
      setTampil(null)
      return undefined
    }
    const mulai = performance.now()
    let bingkai = 0
    const langkah = (waktu) => {
      const t = (waktu - mulai) / DURASI_GULIR
      sekarang.current = nilaiAntara(dari, nilai, t)
      setTampil(t < 1 ? sekarang.current : null)
      if (t < 1) bingkai = requestAnimationFrame(langkah)
    }
    sekarang.current = dari
    setTampil(dari)
    bingkai = requestAnimationFrame(langkah)
    return () => cancelAnimationFrame(bingkai)
  }, [nilai, kunci, diam, ada])

  if (!ada) return kosong
  if (tampil === null) return format(nilai)
  return (
    <span className="gulir">
      <span>{format(nilai)}</span>
      <span aria-hidden="true">{format(tampil)}</span>
    </span>
  )
}

export function UangBergulir({ uang, kunci, diam }) {
  const bagian = [
    ['-', 'masuk', uang.masuk],
    ['+', 'keluar', uang.keluar],
  ].filter(([, , nilai]) => nilai !== null)
  if (!bagian.length) return teksUang(uang)
  return (
    <>
      {bagian.map(([tanda, arah, nilai], i) => (
        <span key={arah}>
          {i ? ' / ' : ''}
          {tanda} <Bergulir nilai={nilai} kunci={`${kunci}-${arah}`} format={formatRupiah} diam={diam} />
        </span>
      ))}
    </>
  )
}
