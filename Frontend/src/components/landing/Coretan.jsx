import { useId } from 'react'

const BENTUK = {
  '3-atas': {
    lebar: 974,
    tinggi: 349,
    tebal: 90,
    jalur: 'M-40 54 L90 45 L250 28 L298 40 L270 74 L200 108 L110 135 L75 150 L105 157 L200 148 L320 134 L500 122 L650 125 L718 142 L690 166 L600 192 L500 208 L478 222 L500 237 L575 250 L592 270 L602 286 L660 298 L700 326 L800 339 L1010 352',
  },
  '3-bawah': {
    lebar: 721,
    tinggi: 347,
    tebal: 74,
    jalur: 'M-40 14 L100 24 L280 30 L318 35 L292 60 L200 92 L120 114 L92 132 L112 142 L200 130 L300 125 L385 120 L372 148 L330 170 L314 190 L330 208 L400 200 L440 190 L426 216 L440 236 L480 236 L500 256 L560 276 L620 291 L660 302 L762 312',
  },
  '4-atas': {
    lebar: 547,
    tinggi: 595,
    tebal: 80,
    jalur: 'M38 -36 L100 90 L150 200 L210 290 L280 360 L330 380 L385 388 L430 386 L450 350 L455 300 L450 240 L420 190 L370 168 L320 170 L305 200 L310 260 L340 320 L380 370 L420 420 L480 480 L585 574',
  },
  '4-bawah': {
    lebar: 470,
    tinggi: 383,
    tebal: 76,
    jalur: 'M-36 14 L40 62 L120 115 L180 155 L220 190 L228 225 L195 248 L130 245 L85 220 L70 185 L75 150 L100 130 L160 128 L230 130 L290 150 L340 200 L400 290 L440 360 L462 420',
  },
}

export default function Coretan({ nama, gerak }) {
  const id = useId()
  const b = BENTUK[nama]
  return (
    <svg className="coretan block h-auto w-full" viewBox={`0 0 ${b.lebar} ${b.tinggi}`} focusable="false">
      {gerak ? (
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={b.lebar} height={b.tinggi}>
          <path d={b.jalur} pathLength="1" fill="none" stroke="#fff" strokeWidth={b.tebal} strokeLinejoin="round" />
        </mask>
      ) : null}
      <image href={`/assets/landing/coretan-${nama}.png`} width={b.lebar} height={b.tinggi} mask={gerak ? `url(#${id})` : undefined} />
    </svg>
  )
}
