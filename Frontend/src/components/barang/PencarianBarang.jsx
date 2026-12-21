import { useState } from 'react'
import FilterKategori from '../FilterKategori.jsx'
import { KATEGORI } from '../../services/katalog.js'

export default function PencarianBarang({ kueri, onKueri, kategori, onKategori }) {
  const [buka, setBuka] = useState(false)
  return (
    <div className="bf-cari">
      <div className="bf-cari-baris">
        <label htmlFor="bf-cari" className="sr-only">
          Cari barang
        </label>
        <input
          id="bf-cari"
          type="search"
          className="bf-cari-isi"
          placeholder="Ketikkan item yang ingin dicari"
          value={kueri}
          onChange={(e) => onKueri(e.target.value)}
        />
        <button type="button" className="bf-kategori" aria-expanded={buka} aria-controls="bf-filter" onClick={() => setBuka((x) => !x)}>
          {kategori ? `Kategori: ${KATEGORI[kategori] ?? kategori}` : 'Kategori'}
        </button>
      </div>
      {buka ? (
        <div id="bf-filter" className="bf-filter">
          <FilterKategori nilai={kategori} onUbah={onKategori} />
        </div>
      ) : null}
    </div>
  )
}
