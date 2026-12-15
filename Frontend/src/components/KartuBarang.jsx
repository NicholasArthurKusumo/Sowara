import { useState } from 'react'
import Ikon from './ui/Ikon.jsx'
import { formatAngka, formatRupiah } from '../lib/format.js'

export default function KartuBarang({ barang, terpilih, onPilih }) {
  const [gagal, setGagal] = useState(false)
  const habis = barang.stok <= 0
  const isi = (
    <>
      <span className="kartu-foto">
        {barang.foto && !gagal ? (
          <img src={barang.foto} alt="" loading="lazy" onError={() => setGagal(true)} />
        ) : (
          <span className="kartu-label" aria-hidden="true">
            {barang.nama}
          </span>
        )}
      </span>
      <span className={barang.foto && !gagal ? 'kartu-nama' : 'sr-saja'}>{barang.nama}</span>
      <span className="kartu-rincian angka">
        {habis ? 'Stok habis' : `Stok ${formatAngka(barang.stok)} ${barang.satuan}`}
      </span>
      <span className="kartu-rincian angka">{formatRupiah(barang.harga)}</span>
      {terpilih ? <Ikon nama="centang" className="kartu-centang" /> : null}
    </>
  )

  if (!onPilih) return <div className="kartu-barang padat">{isi}</div>

  return (
    <button
      type="button"
      className="kartu-barang padat"
      aria-pressed={terpilih}
      onClick={() => onPilih(barang.id)}
    >
      {isi}
    </button>
  )
}
