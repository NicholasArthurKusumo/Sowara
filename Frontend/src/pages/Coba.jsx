import { useRef } from 'react'
import MicFallback from '../three/MicFallback.jsx'
import { useStagger } from '../lib/useStatus.js'
import BackButton from '../components/ui/BackButton.jsx'
import { Tautan } from '../lib/router.jsx'
import Goresan from '../components/akun/Goresan.jsx'

const URUTAN = '.bk, .cb-judul, .cb-mic, .cb-kartu'

export default function Coba() {
  const akar = useRef(null)
  useStagger(akar, URUTAN)
  return (
    <main className="cb" ref={akar}>
      <div className="cb-latar cb-latar-kiri" aria-hidden="true">
        <img src="/assets/akun/coba-kiri.webp" alt="" fetchPriority="high" />
      </div>
      <div className="cb-latar cb-latar-kanan" aria-hidden="true">
        <img src="/assets/akun/coba-kanan.webp" alt="" fetchPriority="high" />
      </div>
      <div className="cb-latar cb-latar-satu" aria-hidden="true" />
      <span className="cb-garis" aria-hidden="true" />
      <Goresan bentuk="kananAtas" />
      <Goresan bentuk="kiriBawah" tunda="0.25s" />
      <Goresan bentuk="ponselAtas" />
      <Goresan bentuk="ponselBawah" tunda="0.25s" />
      <div className="cb-panggung">
        <header className="cb-kepala">
          <BackButton dari="/coba" varian="coba" />
          <div className="cb-judul">
            <h1>Coba Sowara</h1>
            <p>Catat barang yang terjual atau masuk cukup dengan suara. Tidak perlu mengetik satu per satu.</p>
          </div>
        </header>
        <div className="cb-mic" aria-hidden="true">
          <MicFallback />
        </div>
        <div className="cb-pilihan">
          <section className="cb-kartu cb-baru" aria-labelledby="cb-baru-judul">
            <h2 id="cb-baru-judul">Belum punya akun</h2>
            <p>Buat akun untuk warungmu.</p>
            <Tautan ke="/daftar" className="cb-tombol">
              Daftarkan Akun
            </Tautan>
          </section>
          <section className="cb-kartu cb-lama" aria-labelledby="cb-lama-judul">
            <h2 id="cb-lama-judul">Sudah punya akun</h2>
            <p>Lanjut mencatat di warungmu.</p>
            <Tautan ke="/masuk" className="cb-tombol">
              Masuk ke Akun
            </Tautan>
          </section>
        </div>
      </div>
    </main>
  )
}
