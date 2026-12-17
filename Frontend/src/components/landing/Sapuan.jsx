import { useEffect, useState } from 'react'

const JARAK = 48
const TEBAL = JARAK / Math.SQRT2 + 2

const ukur = () => ({ lebar: window.innerWidth, tinggi: window.innerHeight })

export default function Sapuan() {
  const [{ lebar, tinggi }, setUkuran] = useState(ukur)

  useEffect(() => {
    const ubah = () => setUkuran(ukur())
    window.addEventListener('resize', ubah)
    return () => window.removeEventListener('resize', ubah)
  }, [])

  const jumlah = Math.ceil((lebar + tinggi) / JARAK) + 2

  return (
    <div className="sapuan" aria-hidden="true">
      {Array.from({ length: jumlah }, (_, i) => {
        const c = -tinggi + i * JARAK
        const panjang = (tinggi + Math.min(c, 0)) * Math.SQRT2
        const geser = TEBAL * Math.SQRT1_2
        return (
          <span
            key={i}
            style={{
              left: `${c + tinggi + geser - TEBAL / 2}px`,
              bottom: `${-geser}px`,
              width: `${TEBAL}px`,
              height: `${Math.max(0, panjang) + TEBAL * 3}px`,
            }}
          />
        )
      })}
    </div>
  )
}
