import { FotoBarang } from './Foto.jsx'
import { Tautan } from '../../lib/router.jsx'
import { formatAngka } from '../../lib/format.js'

const TAMPIL_MAKS = 4

export default function BannerStok({ banner }) {
  if (!banner) return <aside className="bn bn-muat" aria-hidden="true" />
  if (banner.varian === 'aman') {
    return (
      <aside className="bn bn-aman" aria-label="Status stok">
        <h2>
          Barang dengan
          <br />
          stok sedikit
        </h2>
        <p>Stok barangmu aman semua</p>
      </aside>
    )
  }
  const sisa = banner.barang.length - TAMPIL_MAKS
  return (
    <aside className="bn bn-sedikit" aria-label="Barang dengan stok sedikit">
      <h2>
        Barang dengan
        <br />
        stok sedikit
      </h2>
      <ul>
        {banner.barang.slice(0, TAMPIL_MAKS).map((b) => (
          <li key={b.id}>
            <Tautan ke={`/barang/${b.id}`} className="bn-kartu">
              <span className="bn-foto">
                <FotoBarang item={b} />
              </span>
              <span className="bn-teks">
                <strong>{b.nama}</strong>
                <span className="angka">Stok saat ini : {formatAngka(b.stok)}</span>
                {b.saran > 0 ? <span className="angka">Disarankan: +{formatAngka(b.saran)}</span> : null}
              </span>
            </Tautan>
          </li>
        ))}
      </ul>
      {sisa > 0 ? <p className="bn-sisa">dan {sisa} barang lainnya</p> : null}
    </aside>
  )
}
