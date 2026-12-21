import { Fragment, useEffect, useId, useRef, useState } from 'react'
import Goresan from './Goresan.jsx'
import Ikon from '../ui/Ikon.jsx'

export function Bingkai({ varian, foto, posisi, tahap, children }) {
  return (
    <main className={`au au-${varian}`} data-tahap-halaman={tahap}>
      <div className={tahap ? 'au-foto au-foto-geser' : 'au-foto'} data-tahap={tahap} aria-hidden="true">
        <img
          src={foto}
          alt=""
          style={{ objectPosition: `${tahap ? 46 : posisi}% 50%` }}
          fetchPriority="high"
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      </div>
      <Goresan bentuk={varian === 'masuk' ? 'kananAtas' : 'kiriBawah'} />
      <div className="au-garis" aria-hidden="true" />
      <div className="au-isi">{children}</div>
    </main>
  )
}

const JUDUL_TAHAP = { 1: 'Tulis Data Akunmu', 2: 'Tulis Data Tokomu', 3: 'Pilih barang daganganmu' }
const IKON_TAHAP = ['ikon-berkas', 'ikon-toko-aktif', 'ikon-keranjang']
const IKON_TAHAP_3 = ['ikon-berkas', 'ikon-toko-aktif-3', 'ikon-keranjang-aktif-3']

let tahapTerakhir = null

export function Tahapan({ aktif }) {
  const [tampil, setTampil] = useState(aktif === 1 ? 1 : (tahapTerakhir ?? aktif))
  const langkah = useRef(null)

  useEffect(() => {
    const kerangka = requestAnimationFrame(() => {
      langkah.current?.getBoundingClientRect()
      setTampil(aktif)
      tahapTerakhir = aktif
    })
    return () => cancelAnimationFrame(kerangka)
  }, [aktif])

  return (
    <div className="au-tahap">
      <p className="au-tahap-judul">
        Tahap {aktif}: {JUDUL_TAHAP[aktif]}
      </p>
      <div className="au-langkah" ref={langkah} role="img" aria-label={`Tahap ${aktif} dari 3`}>
        {IKON_TAHAP.map((ikon, i) => (
          <Fragment key={ikon}>
            {i > 0 ? (
              <span className="au-batang">
                <span className="au-batang-isi" data-penuh={i < tampil ? '' : undefined} />
              </span>
            ) : null}
            <span className="au-bulat" data-tercapai={i + 1 <= aktif ? '' : undefined}>
              <img src={`/assets/akun/${aktif === 3 ? IKON_TAHAP_3[i] : ikon}.svg`} alt="" data-redup={i + 1 > aktif && i === 1 ? '' : undefined} />
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  )
}

export function RuasAuth({ label, galat, matamata = false, type = 'text', ...sisa }) {
  const id = useId()
  const [lihat, setLihat] = useState(false)
  return (
    <div className="au-ruas">
      <label htmlFor={id} className="au-label">
        {label} *
      </label>
      <div className="au-masukan">
        <input
          id={id}
          className="au-input"
          type={matamata && lihat ? 'text' : type}
          aria-invalid={galat ? 'true' : undefined}
          aria-describedby={galat ? `${id}-galat` : undefined}
          required
          {...sisa}
        />
        {matamata ? (
          <button
            type="button"
            className="au-mata"
            aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={lihat}
            onClick={() => setLihat((x) => !x)}
          >
            <Ikon nama={lihat ? 'mata-mati' : 'mata'} ukuran={28} />
          </button>
        ) : null}
      </div>
      {galat ? (
        <p id={`${id}-galat`} className="au-galat" role="alert">
          {galat}
        </p>
      ) : null}
    </div>
  )
}

export function AlasanKunci({ id, teks, peringatan = false }) {
  if (!teks) return null
  return (
    <p id={id} className="alasan-kunci" role={peringatan ? 'alert' : undefined}>
      {teks}
    </p>
  )
}

export function BarisKunci({ id, teks, peringatan = false, children }) {
  return (
    <>
      <AlasanKunci id={id} teks={teks} peringatan={peringatan} />
      {children}
    </>
  )
}

export function TombolGoogle({ onKlik, sibuk }) {
  return (
    <button type="button" className="au-tombol au-tombol-garis" onClick={onKlik} disabled={sibuk}>
      Lanjutkan dengan Google
    </button>
  )
}
