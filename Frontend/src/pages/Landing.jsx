import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'

export default function Landing() {
  return (
    <div className="halaman-tengah">
      <h1>Sowara</h1>
      <p>Catat stok dan penjualan warung lewat suara.</p>
      <div className="kelompok-tombol">
        <Tombol varian="primer" onClick={() => pindah('/daftar')}>
          Daftar
        </Tombol>
        <Tombol onClick={() => pindah('/masuk')}>Masuk</Tombol>
      </div>
    </div>
  )
}
