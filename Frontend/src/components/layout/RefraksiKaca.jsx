import { useEffect, useState } from 'react'

const TEPI = 14

function buatPeta(lebar, tinggi, radius) {
  const kanvas = document.createElement('canvas')
  kanvas.width = lebar
  kanvas.height = tinggi
  const ctx = kanvas.getContext('2d')
  const data = ctx.createImageData(lebar, tinggi)
  const setengahX = lebar / 2
  const setengahY = tinggi / 2
  for (let y = 0; y < tinggi; y += 1) {
    for (let x = 0; x < lebar; x += 1) {
      const px = x + 0.5 - setengahX
      const py = y + 0.5 - setengahY
      const qx = Math.abs(px) - (setengahX - radius)
      const qy = Math.abs(py) - (setengahY - radius)
      const luarX = Math.max(qx, 0)
      const luarY = Math.max(qy, 0)
      const panjang = Math.sqrt(luarX * luarX + luarY * luarY)
      const jarak = panjang + Math.min(Math.max(qx, qy), 0) - radius
      const dalam = -jarak
      const i = (y * lebar + x) * 4
      let r = 128
      let g = 128
      if (dalam >= 0 && dalam < TEPI) {
        const kuat = 1 - dalam / TEPI
        const e = kuat * kuat * (3 - 2 * kuat)
        let nx
        let ny
        if (panjang > 0) {
          nx = (luarX / panjang) * Math.sign(px)
          ny = (luarY / panjang) * Math.sign(py)
        } else if (qx > qy) {
          nx = Math.sign(px)
          ny = 0
        } else {
          nx = 0
          ny = Math.sign(py)
        }
        r = Math.round(128 + nx * e * 127)
        g = Math.round(128 + ny * e * 127)
      }
      data.data[i] = r
      data.data[i + 1] = g
      data.data[i + 2] = 128
      data.data[i + 3] = 255
    }
  }
  ctx.putImageData(data, 0, 0)
  return kanvas.toDataURL()
}

export default function RefraksiKaca({ target, id }) {
  const [peta, setPeta] = useState(null)

  useEffect(() => {
    const el = target.current
    if (!el) return undefined
    const perbarui = () => {
      const kotak = el.getBoundingClientRect()
      const lebar = Math.round(kotak.width)
      const tinggi = Math.round(kotak.height)
      if (lebar <= 0 || tinggi <= 0) return
      const gaya = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
      const radius = Math.min(gaya, Math.min(lebar, tinggi) / 2)
      setPeta({ lebar, tinggi, url: buatPeta(lebar, tinggi, radius) })
    }
    perbarui()
    const pengamat = new ResizeObserver(perbarui)
    pengamat.observe(el)
    return () => pengamat.disconnect()
  }, [target])

  if (!peta) return null
  return (
    <svg className="sr-saja" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id={id} x="0" y="0" width={peta.lebar} height={peta.tinggi} filterUnits="userSpaceOnUse">
        <feImage href={peta.url} x="0" y="0" width={peta.lebar} height={peta.tinggi} result="peta" />
        <feDisplacementMap in="SourceGraphic" in2="peta" scale="18" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}
