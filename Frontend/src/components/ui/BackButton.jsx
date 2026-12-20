import { tujuanKembali } from '../../lib/kembali.js'
import { pindah } from '../../lib/router.jsx'

const SUMBER = {
  biasa: '/assets/akun/kembali-biasa.svg',
  detail: '/assets/akun/kembali-detail.svg',
  coba: '/assets/akun/coba-kembali.svg',
}

export default function BackButton({ dari, sebelum, onKlik, varian = 'biasa' }) {
  function klik() {
    if (onKlik) {
      onKlik()
      return
    }
    sebelum?.()
    pindah(tujuanKembali(dari))
  }

  return (
    <button type="button" className={`bk bk-${varian}`} aria-label="Kembali" onClick={klik}>
      <picture>
        <source media="(max-width: 767.98px)" srcSet="/assets/akun/kembali-ponsel.svg" />
        <img src={SUMBER[varian]} alt="" />
      </picture>
    </button>
  )
}
