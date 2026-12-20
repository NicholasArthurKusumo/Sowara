import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { BENTUK_GORESAN } from './bentukGoresan.js'
import { amatiSekali } from '../../lib/amati.js'

const tergambar = new Set()

export default function Goresan({ bentuk, kelas = '', tunda = '0s', sekali = false, kunci }) {
  const id = useId()
  const b = BENTUK_GORESAN[bentuk]
  const penanda = kunci ?? bentuk
  const [statis] = useState(() => sekali && tergambar.has(penanda))

  useEffect(() => {
    if (sekali) tergambar.add(penanda)
    else if (bentuk !== 'detail') tergambar.clear()
  }, [sekali, penanda, bentuk])

  const ref = useRef(null)
  useLayoutEffect(() => (statis ? undefined : amatiSekali(ref.current)), [statis])

  const g = b.gambar
  return (
    <svg
      ref={ref}
      className={`gr gr-${bentuk} ${kelas}`.trim()}
      viewBox={`0 0 ${b.w} ${b.h}`}
      aria-hidden="true"
      focusable="false"
      data-statis={statis ? '' : undefined}
      style={{ '--tunda': tunda, '--dur': b.durasi }}
    >
      {statis ? null : (
        <mask id={id} maskUnits="userSpaceOnUse" x={g.x - 60} y={g.y - 60} width={g.w + 120} height={g.h + 120}>
          <path
            d={b.d}
            transform={b.geser}
            pathLength="1"
            fill="none"
            stroke="#fff"
            strokeWidth={b.tebal}
            strokeLinejoin="round"
          />
        </mask>
      )}
      <image href={g.href} x={g.x} y={g.y} width={g.w} height={g.h} mask={statis ? undefined : `url(#${id})`} />
    </svg>
  )
}
