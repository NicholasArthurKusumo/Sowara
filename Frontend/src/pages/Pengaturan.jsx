import Kosong from './Kosong.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { keluar } from '../services/auth.js'
import { pindah } from '../lib/router.jsx'

export default function Pengaturan() {
  return (
    <Kosong judul="Pengaturan">
      <div className="hanya-hp">
        <Tombol
          ikon="keluar"
          onClick={() => {
            keluar()
            pindah('/masuk')
          }}
        >
          Keluar
        </Tombol>
      </div>
    </Kosong>
  )
}
