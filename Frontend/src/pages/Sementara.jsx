import BackButton from '../components/ui/BackButton.jsx'
import { pindah } from '../lib/router.jsx'

export default function Sementara({ judul }) {
  return (
    <div className="br-sementara">
      <BackButton onKlik={() => pindah('/beranda')} />
      <h1>{judul}</h1>
    </div>
  )
}
