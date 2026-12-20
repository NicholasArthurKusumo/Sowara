import { useEffect, useRef, useState } from 'react'
import { formatAngka } from '../../lib/format.js'

const TINGGI = 220
const ATAS = 28
const BAWAH = 36

function useLebar() {
  const ref = useRef(null)
  const [lebar, setLebar] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ukur = () => setLebar(el.clientWidth)
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(el)
    return () => pengamat.disconnect()
  }, [])
  return [ref, lebar]
}

export default function GrafikBatang({
  judul,
  ringkasan,
  data,
  seri,
  format = formatAngka,
  tumbuh = false,
  kunciUlang,
}) {
  const [ref, lebar] = useLebar()
  const banyak = data.length
  const jumlahSeri = seri.length
  const kiri = 0
  const area = Math.max(0, lebar - kiri)
  const lebarGrup = banyak ? area / banyak : 0
  const celah = Math.min(lebarGrup * 0.28, 12)
  const lebarBatang = Math.max(1, (lebarGrup - celah) / jumlahSeri)
  const tinggiIsi = TINGGI - ATAS - BAWAH
  const maks = Math.max(0, ...data.flatMap((d) => seri.map((s) => d[s.kunci] ?? 0)))
  const langkahLabel = Math.max(1, Math.ceil(56 / Math.max(1, lebarGrup)))
  const tampilNilai = banyak <= 7
  const kunciMaks = seri.length ? seri[0].kunci : null

  return (
    <figure className="grafik" aria-label={`${judul}. ${ringkasan}`}>
      <figcaption className="grafik-judul">{judul}</figcaption>
      {jumlahSeri > 1 ? (
        <ul className="grafik-legenda">
          {seri.map((s, i) => (
            <li key={s.kunci}>
              <span className={`grafik-kunci grafik-kunci-${i}`} aria-hidden="true" />
              {s.nama}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grafik-area" ref={ref}>
        {lebar > 0 ? (
          <svg
            key={kunciUlang}
            width={lebar}
            height={TINGGI}
            viewBox={`0 0 ${lebar} ${TINGGI}`}
            role="img"
            aria-label={judul}
            className={tumbuh ? 'grafik-svg grafik-tumbuh' : 'grafik-svg'}
          >
            <line
              x1={0}
              x2={lebar}
              y1={ATAS + tinggiIsi}
              y2={ATAS + tinggiIsi}
              className="grafik-sumbu"
            />
            {maks > 0 ? (
              <line x1={0} x2={lebar} y1={ATAS} y2={ATAS} className="grafik-garis" />
            ) : null}
            {data.map((d, i) => {
              const x0 = kiri + i * lebarGrup + celah / 2
              return (
                <g key={d.label + i}>
                  {seri.map((s, k) => {
                    const nilai = d[s.kunci] ?? 0
                    const tinggi = maks > 0 ? (nilai / maks) * tinggiIsi : 0
                    const x = x0 + k * lebarBatang
                    const puncak = k === 0 && kunciMaks && nilai === maks && maks > 0
                    return (
                      <g key={s.kunci}>
                        {tinggi > 0 ? (
                          <rect
                            x={x}
                            y={ATAS + tinggiIsi - tinggi}
                            width={Math.max(1, lebarBatang - (jumlahSeri > 1 ? 1 : 0))}
                            height={tinggi}
                            className={
                              puncak
                                ? 'grafik-batang grafik-puncak'
                                : `grafik-batang grafik-batang-${k}`
                            }
                          />
                        ) : null}
                        {tampilNilai && nilai > 0 && jumlahSeri === 1 ? (
                          <text
                            x={x + lebarBatang / 2}
                            y={ATAS + tinggiIsi - tinggi - 6}
                            textAnchor="middle"
                            className="grafik-nilai"
                          >
                            {format(nilai)}
                          </text>
                        ) : null}
                      </g>
                    )
                  })}
                  {i % langkahLabel === 0 ? (
                    <text
                      x={kiri + i * lebarGrup + lebarGrup / 2}
                      y={TINGGI - 10}
                      textAnchor="middle"
                      className="grafik-label"
                    >
                      {d.label}
                    </text>
                  ) : null}
                </g>
              )
            })}
            {banyak > 7 && maks > 0 ? (
              <text x={0} y={ATAS - 8} className="grafik-nilai">
                {`Tertinggi ${format(maks)}`}
              </text>
            ) : null}
          </svg>
        ) : null}
      </div>
      <table className="sr-only">
        <caption>{judul}</caption>
        <thead>
          <tr>
            <th>Tanggal</th>
            {seri.map((s) => (
              <th key={s.kunci}>{s.nama}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={d.label + i}>
              <td>{d.label}</td>
              {seri.map((s) => (
                <td key={s.kunci}>{format(d[s.kunci] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
