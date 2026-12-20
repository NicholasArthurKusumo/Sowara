import BackButton from '../components/ui/BackButton.jsx'
import { pindah } from '../lib/router.jsx'

export default function Sementara({ judul, pesan, kembali = '/beranda' }) {
  return (
    <div className="br-sementara">
      <BackButton onKlik={() => pindah(kembali)} />
      <h1>{judul}</h1>
      {pesan ? <p>{pesan}</p> : null}
    </div>
  )
}
