import { skalaSumbu } from '../../lib/analisa7.js'
import { tanggalPendek } from '../../lib/tanggal.js'
import { Tautan } from '../../lib/router.jsx'
import { Galat, Kerangka, Petunjuk } from './Keadaan.jsx'

const KIRI = 34
const ATAS = 8
const TINGGI = 180
const LEBAR_HARI = 58
const BATANG = 22

function Batang({ data }) {
  const { maks, garis } = skalaSumbu(Math.max(...data.flatMap((h) => [h.masuk, h.terjual])))
  const dasar = ATAS + TINGGI
  const lebar = KIRI + data.length * LEBAR_HARI
  return (
    <svg viewBox={`0 0 ${lebar} ${dasar + 22}`} className="lp-batang" role="group" aria-label="Grafik batang per hari">
      <path d={`M ${KIRI} 0 V ${dasar} H ${lebar}`} fill="none" stroke="currentColor" strokeWidth="2" />
      {garis.map((nilai) => (
        <text key={nilai} x={KIRI - 7} y={dasar - (nilai / maks) * TINGGI + 5} textAnchor="end">
          {nilai}
        </text>
      ))}
      {data.map((hari, i) => {
        const x = KIRI + i * LEBAR_HARI + (LEBAR_HARI - BATANG * 2) / 2
        const label = `${tanggalPendek(hari.tanggal)}: ${hari.masuk} masuk, ${hari.terjual} terjual`
        return (
          <g key={hari.tanggal} role="img" aria-label={label}>
            <title>{label}</title>
            {[hari.masuk, hari.terjual].map((nilai, sisi) => (
              <rect
                key={sisi}
                x={x + sisi * BATANG}
                y={dasar - (nilai / maks) * TINGGI}
                width={BATANG}
                height={(nilai / maks) * TINGGI}
                className={sisi ? 'lp-isi-keluar' : 'lp-isi-masuk'}
                stroke={nilai ? '#fffff0' : 'none'}
              />
            ))}
            <text x={x + BATANG} y={dasar + 18} textAnchor="middle">
              {tanggalPendek(hari.tanggal)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function Grafik({ data, galat, onUlang }) {
  const kepala = (
    <span className="lp-grafik-kepala">
      <h2>Transaksi stok barang 7 hari terakhir</h2>
      <span className="lp-legenda">
        <span>
          <i className="lp-kotak-masuk" aria-hidden="true" />
          Barang Masuk
        </span>
        <span>
          <i className="lp-kotak-keluar" aria-hidden="true" />
          Barang Terjual
        </span>
      </span>
    </span>
  )
  if (!data) {
    return (
      <section className="lp-kartu lp-grafik">
        {kepala}
        {galat ? <Galat pesan={galat} onUlang={onUlang} /> : <Kerangka label="Memuat grafik" />}
      </section>
    )
  }
  return (
    <Tautan ke="/analisa/minggu" className="lp-kartu lp-grafik lp-tautan">
      {kepala}
      <Petunjuk />
      {data.every((h) => !h.masuk && !h.terjual) ? (
        <p className="lp-kosong">Belum ada transaksi terkonfirmasi dalam 7 hari terakhir.</p>
      ) : (
        <Batang data={data} />
      )}
    </Tautan>
  )
}
