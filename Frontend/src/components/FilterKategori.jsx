import { KATEGORI } from '../services/katalog.js'

export default function FilterKategori({ nilai = null, onUbah, label = 'Kategori barang' }) {
  return (
    <div className="chip-lajur" role="group" aria-label={label}>
      <button type="button" className="chip" aria-pressed={nilai === null} onClick={() => onUbah(null)}>
        Semua
      </button>
      {Object.entries(KATEGORI).map(([slug, nama]) => (
        <button key={slug} type="button" className="chip" aria-pressed={nilai === slug} onClick={() => onUbah(slug)}>
          {nama}
        </button>
      ))}
    </div>
  )
}
