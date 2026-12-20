import { useState } from 'react'
import { formatAngka, formatRupiah } from '../../lib/format.js'
import { namaHari } from '../../lib/tanggal.js'
import { dariTersimpan, jamPendek, labelJenis, nilaiItem } from '../../lib/transaksiAturan.js'
import IkonKotak from '../beranda/IkonKotak.jsx'
import { Galat, Kerangka } from './Keadaan.jsx'

const SARING = [
  ['semua', 'Semua', 'transaksi terkonfirmasi'],
  ['masuk', 'Barang Masuk', 'barang masuk'],
  ['terjual', 'Barang Keluar', 'barang keluar'],
]

function Baris({ baris, barang, Judul }) {
  const nilai = nilaiItem(dariTersimpan(baris), [])
  const masuk = baris.jenis === 'masuk'
  const satuan = baris.satuan ?? barang.find((b) => b.id === baris.barang_id)?.satuan ?? ''
  return (
    <li className="lp-riwayat-baris">
      <Judul>{baris.barang_nama ?? 'Tidak Diketahui'}</Judul>
      <p className="lp-riwayat-uang">
        {nilai === null ? (
          <small>{masuk ? 'Harga beli belum diisi' : 'Belum bisa dihitung'}</small>
        ) : (
          `${nilai < 0 ? '-' : '+'}${formatRupiah(Math.abs(nilai))}`
        )}
      </p>
      <p>
        {masuk ? 'Masuk' : 'Terjual'} {formatAngka(baris.jumlah)} {satuan}
      </p>
      <p>Dicatat: {jamPendek(baris.waktu)}</p>
      <span className="lp-riwayat-jenis">
        <IkonKotak arah={masuk ? 'masuk' : 'keluar'} krem />
        {labelJenis(baris.jenis)}
      </span>
    </li>
  )
}

export default function Riwayat({ data, konteks = 'tanggal', galat, onUlang }) {
  const [saring, setSaring] = useState('semua')
  const mingguan = konteks === 'minggu'
  const semua = data ? (mingguan ? data.hari.toReversed() : [{ baris: data.baris }]) : []
  const tampil = semua
    .map((h) => ({ ...h, baris: h.baris.filter((b) => saring === 'semua' || b.jenis === saring) }))
    .filter((h) => h.baris.length)
  const gerak = tampil.reduce((n, h) => n + h.baris.length, 0) <= 12
  let isi
  if (!data) isi = galat ? <Galat pesan={galat} onUlang={onUlang} /> : <Kerangka label="Memuat riwayat" />
  else if (!tampil.length) isi = <p className="lp-kosong">{`Belum ada ${SARING.find(([k]) => k === saring)[2]} pada ${konteks} ini.`}</p>
  else {
    isi = (
      <div className="lp-riwayat-gulir" tabIndex={0} role="region" aria-label="Daftar transaksi">
        {tampil.map((h) => (
          <div key={h.tanggal ?? 'hari'}>
            {mingguan ? <h3 className="lp-riwayat-hari">{namaHari(h.tanggal)}</h3> : null}
            <ul className={gerak ? 'gerak-daftar' : undefined}>
              {h.baris.map((b) => (
                <Baris key={b.id} baris={b} barang={data.barang} Judul={mingguan ? 'h4' : 'h3'} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  }
  return (
    <section className="lp-kartu lp-riwayat" aria-labelledby="lp-riwayat-judul">
      <div className="lp-riwayat-kepala">
        <img src="/assets/analisa/riwayat.svg" alt="" width="22" height="22" />
        <h2 id="lp-riwayat-judul">Riwayat Transaksi</h2>
      </div>
      <div className="lp-saring" role="group" aria-label="Saring transaksi">
        {SARING.map(([kunci, teks]) => (
          <button key={kunci} type="button" aria-pressed={saring === kunci} onClick={() => setSaring(kunci)}>
            {teks}
          </button>
        ))}
      </div>
      {isi}
    </section>
  )
}
