import { Tautan } from '../../lib/router.jsx'
import Ikon from '../ui/Ikon.jsx'

export default function Ajakan() {
  return (
    <section className="bagian ajakan" aria-labelledby="judul-ajakan">
      <h2 id="judul-ajakan" className="judul-bagian">
        Siap mencatat tanpa mengetik?
      </h2>
      <Tautan ke="/coba" className="tombol tombol-primer ajakan-tombol">
        <Ikon nama="mikrofon" ukuran={18} />
        Coba Sowara
      </Tautan>
    </section>
  )
}
