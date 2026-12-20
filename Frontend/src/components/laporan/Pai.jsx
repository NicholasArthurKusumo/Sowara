import { irisanPai, jalurIrisan } from '../../lib/analisa7.js'
import { tanggalHariBulan } from '../../lib/tanggal.js'
import { Tautan } from '../../lib/router.jsx'
import { Galat, Kerangka, Petunjuk } from './Keadaan.jsx'

function Isi({ judul, konteks, masuk, terjual }) {
  const irisan = irisanPai(masuk, terjual)
  if (irisan.kosong) return <p className="lp-kosong">Belum ada transaksi terkonfirmasi pada {konteks} ini.</p>
  return (
    <div className="lp-pai-isi">
      <p className="lp-pai-masuk">
        <i aria-hidden="true" />
        {masuk} Barang Masuk
      </p>
      <svg viewBox="0 0 200 200" role="img" aria-label={`${judul}: ${masuk} masuk, ${terjual} keluar`}>
        <circle cx="100" cy="100" r="100" className={irisan.penuh === 'masuk' ? 'lp-isi-masuk' : 'lp-isi-keluar'} />
        {irisan.penuh ? null : <path d={jalurIrisan(irisan.masuk)} className="lp-isi-masuk" />}
      </svg>
      <p className="lp-pai-keluar">
        <i aria-hidden="true" />
        {terjual} Barang Keluar
      </p>
    </div>
  )
}

export default function Pai({ tanggal, judul = tanggalHariBulan(tanggal), konteks = 'tanggal', data, galat, onUlang, ke }) {
  const isi = (
    <>
      <h2>
        Transaksi
        <br />
        {judul}
      </h2>
      {data ? <Isi judul={judul} konteks={konteks} masuk={data.masuk} terjual={data.terjual} /> : null}
    </>
  )
  if (!data) {
    return (
      <section className="lp-kartu lp-pai">
        {isi}
        {galat ? <Galat pesan={galat} onUlang={onUlang} /> : <Kerangka label="Memuat diagram" baris={1} />}
      </section>
    )
  }
  if (!ke) return <section className="lp-kartu lp-pai">{isi}</section>
  return (
    <Tautan ke={ke} className="lp-kartu lp-pai lp-tautan">
      {isi}
      <Petunjuk />
    </Tautan>
  )
}
