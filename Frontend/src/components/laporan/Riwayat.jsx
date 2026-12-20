import { useState } from 'react'
import { formatAngka, formatRupiah } from '../../lib/format.js'
import { dariTersimpan, jamPendek, labelJenis, nilaiItem } from '../../lib/transaksiAturan.js'
import IkonKotak from '../beranda/IkonKotak.jsx'
import { Galat, Kerangka } from './Keadaan.jsx'

const SARING = [
  ['semua', 'Semua', 'Belum ada transaksi terkonfirmasi pada tanggal ini.'],
  ['masuk', 'Barang Masuk', 'Belum ada barang masuk pada tanggal ini.'],
  ['terjual', 'Barang Keluar', 'Belum ada barang keluar pada tanggal ini.'],
]

function Baris({ baris, barang }) {
  const nilai = nilaiItem(dariTersimpan(baris), [])
  const masuk = baris.jenis === 'masuk'
  const satuan = baris.satuan ?? barang.find((b) => b.id === baris.barang_id)?.satuan ?? ''
  return (
    <li className="lp-riwayat-baris">
      <h3>{baris.barang_nama ?? 'Tidak Diketahui'}</h3>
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

export default function Riwayat({ data, galat, onUlang }) {
  const [saring, setSaring] = useState('semua')
  const tampil = data?.baris.filter((b) => saring === 'semua' || b.jenis === saring)
  let isi
  if (!data) isi = galat ? <Galat pesan={galat} onUlang={onUlang} /> : <Kerangka label="Memuat riwayat" />
  else if (!tampil.length) isi = <p className="lp-kosong">{SARING.find(([k]) => k === saring)[2]}</p>
  else {
    isi = (
      <ul className="gerak-daftar" tabIndex={0} aria-label="Daftar transaksi">
        {tampil.map((b) => (
          <Baris key={b.id} baris={b} barang={data.barang} />
        ))}
      </ul>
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
