import { useState } from 'react'
import Ikon from './ui/Ikon.jsx'
import { formatAngka, formatRupiah } from '../lib/format.js'

export default function KartuBarang({ barang, terpilih, onPilih, tampilkanStok = true, tampilkanHarga = true, lepas = false, keterangan }) {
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
      <span className="kartu-teks">
        {keterangan ? <span className="kartu-rincian">{keterangan}</span> : null}
        {tampilkanStok ? (
          <span className={habis ? 'kartu-rincian kartu-habis angka' : 'kartu-rincian angka'}>
            {habis ? 'Stok habis' : `Stok ${formatAngka(barang.stok)} ${barang.satuan}`}
          </span>
        ) : null}
        {tampilkanHarga ? (
          barang.harga > 0 ? (
            <span className="kartu-rincian angka">{formatRupiah(barang.harga)}</span>
          ) : (
            <span className="tag">Harga belum diisi</span>
          )
        ) : null}
      </span>
      {terpilih ? <Ikon nama="centang" className="kartu-centang" /> : null}
    </>
  )

  const kelas = lepas ? 'kartu-barang kartu-lepas' : 'kartu-barang padat'
  if (!onPilih) return <div className={kelas}>{isi}</div>

  return (
    <button
      type="button"
      className={kelas}
      aria-pressed={terpilih}
      onClick={() => onPilih(barang.id)}
    >
      {isi}
    </button>
  )
}
