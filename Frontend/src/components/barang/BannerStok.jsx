import { FotoBarang } from './Foto.jsx'
import { GalatForm } from '../ui/Status.jsx'
import { Tautan } from '../../lib/router.jsx'
import { formatAngka } from '../../lib/format.js'

const TAMPIL_MAKS = 4

export default function BannerStok({ banner, galat, onUlang }) {
  if (galat) {
    return (
      <aside key="galat" className="bn bn-galat" aria-label="Barang dengan stok sedikit">
        <h2>
          Barang dengan
          <br />
          stok sedikit
        </h2>
        <GalatForm pesan="Saran stok belum bisa dimuat. Cek koneksi internet, lalu tekan Coba lagi." onUlang={onUlang} />
      </aside>
    )
  }
  if (!banner) {
    return (
      <aside key="muat" className="bn bn-muat" aria-busy="true" aria-label="Memuat saran stok">
        <span className="kerangka bn-kerangka-judul" aria-hidden="true" />
        <span className="kerangka bn-kerangka-kartu" aria-hidden="true" />
        <span className="kerangka bn-kerangka-kartu" aria-hidden="true" />
      </aside>
    )
  }
  if (banner.varian === 'aman') {
    return (
      <aside key="aman" className="bn bn-aman" aria-label="Status stok">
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
    <aside key="sedikit" className="bn bn-sedikit" aria-label="Barang dengan stok sedikit">
      <h2>
        Barang dengan
        <br />
        stok sedikit
      </h2>
      <ul>
        {banner.barang.slice(0, TAMPIL_MAKS).map((b, i) => (
          <li key={b.id} style={{ '--i': i }}>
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
