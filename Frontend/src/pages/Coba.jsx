import TataAkun from '../components/akun/TataAkun.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'

export default function Coba() {
  return (
    <TataAkun>
      <div className="form-kartu kaca akun-kartu">
        <h1>Coba Sowara</h1>
        <p>Catat barang yang terjual atau masuk cukup dengan suara. Tidak perlu mengetik satu per satu.</p>
        <div className="akun-pilihan">
          <h2>Sudah punya akun</h2>
          <p>Lanjut mencatat di warungmu.</p>
          <Tombol varian="primer" penuh onClick={() => pindah('/masuk')}>
            Masuk
          </Tombol>
        </div>
        <div className="akun-pilihan">
          <h2>Baru mulai</h2>
          <p>Buat akun untuk warungmu.</p>
          <Tombol penuh onClick={() => pindah('/daftar')}>
            Daftar
          </Tombol>
        </div>
      </div>
    </TataAkun>
  )
}
