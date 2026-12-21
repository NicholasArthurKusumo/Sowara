import { useEffect, useState } from 'react'
import { Galat } from '../laporan/Keadaan.jsx'
import { JENIS_HARI, RENTANG, jalurBusur, modelGrafik } from '../../lib/riwayatAgregat.js'
import { formatAngka } from '../../lib/format.js'
import { PESAN_HARI_KOSONG, PESAN_RENTANG_KOSONG } from '../../lib/keadaanBarang.js'

const TINGGI = 160
const LEBAR_KELOMPOK = 56

function Pai({ model }) {
  if (model.kosong) return <p className="lp-kosong">{PESAN_HARI_KOSONG}</p>
  return (
    <div className="rw-pai">
      <svg viewBox="0 0 200 200" role="img" aria-label="Transaksi barang hari ini per jenis">
        {model.irisan.map((i) =>
          i.penuh ? (
            <circle key={i.kunci} cx="100" cy="100" r="100" className={`rw-${i.kunci}`} />
          ) : (
            <path key={i.kunci} d={jalurBusur(i.mulai, i.akhir)} className={`rw-${i.kunci}`} />
          ),
        )}
      </svg>
      <ul className="rw-legenda">
        {JENIS_HARI.map((j) => (
          <li key={j.kunci}>
            <i className={`rw-${j.kunci}`} aria-hidden="true" />
            <span className="angka">
              {j.label}: {model.irisan.find((i) => i.kunci === j.kunci)?.nilai ?? 0}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

let sudahDigambar = false

function Batang({ model }) {
  const [gambar] = useState(() => !sudahDigambar)
  useEffect(() => {
    sudahDigambar = true
  }, [])
  if (model.kosong) return <p className="lp-kosong">{PESAN_RENTANG_KOSONG}</p>
  const lebar = Math.max(model.batang.length * LEBAR_KELOMPOK + 40, 200)
  const skala = (n) => (n / model.maks) * TINGGI
  return (
    <div className="rw-batang">
      <svg viewBox={`0 0 ${lebar} ${TINGGI + 40}`} role="img" aria-label="Grafik barang masuk dan terjual">
        {model.garis.map((g) => (
          <g key={g}>
            <line x1="32" x2={lebar} y1={TINGGI - skala(g) + 4} y2={TINGGI - skala(g) + 4} className="rw-garis" />
            <text x="28" y={TINGGI - skala(g) + 8} textAnchor="end" className="rw-teks">
              {formatAngka(g)}
            </text>
          </g>
        ))}
        <line x1="32" x2={lebar} y1={TINGGI + 4} y2={TINGGI + 4} className="rw-sumbu" pathLength="1" data-gambar={gambar ? '' : undefined} />
        <line x1="32" x2="32" y1="0" y2={TINGGI + 4} className="rw-sumbu" pathLength="1" data-gambar={gambar ? '' : undefined} />
        {model.batang.map((b, i) => {
          const x = 40 + i * LEBAR_KELOMPOK
          return (
            <g key={b.label}>
              <rect x={x} y={TINGGI + 4 - skala(b.masuk)} width="16" height={skala(b.masuk)} className="rw-masuk" />
              <rect x={x + 18} y={TINGGI + 4 - skala(b.terjual)} width="16" height={skala(b.terjual)} className="rw-terjual" />
              <text x={x + 17} y={TINGGI + 22} textAnchor="middle" className="rw-teks">
                {b.label}
              </text>
            </g>
          )
        })}
      </svg>
      <ul className="rw-legenda">
        <li>
          <i className="rw-masuk" aria-hidden="true" />
          Barang Masuk
        </li>
        <li>
          <i className="rw-terjual" aria-hidden="true" />
          Barang Terjual
        </li>
      </ul>
    </div>
  )
}

const JUDUL = {
  hari: 'Transaksi stok barang hari ini',
  minggu: 'Transaksi stok barang 7 hari terakhir',
  bulan: 'Transaksi stok barang 4 minggu terakhir',
}

export default function GrafikRiwayat({ rentang, onRentang, muat }) {
  const model = modelGrafik(muat.data)
  return (
    <section className="rw" aria-labelledby="judul-riwayat">
      <h2 id="judul-riwayat">{JUDUL[rentang]}</h2>
      <div className="rw-pilih" role="group" aria-label="Rentang grafik">
        {RENTANG.map((r) => (
          <button key={r.kunci} type="button" className="rw-chip" aria-pressed={rentang === r.kunci} onClick={() => onRentang(r.kunci)}>
            {r.label}
          </button>
        ))}
      </div>
      {muat.galat ? (
        <Galat pesan={`${muat.galat} Cek koneksi internet, lalu tekan Coba lagi untuk memuat grafik.`} onUlang={() => muat.ulang()} />
      ) : !muat.siap || !model ? (
        <span className="kerangka rw-kerangka" role="status" aria-busy="true" aria-label="Memuat grafik" />
      ) : model.rentang === 'hari' ? (
        <Pai model={model} />
      ) : (
        <Batang model={model} />
      )}
    </section>
  )
}
