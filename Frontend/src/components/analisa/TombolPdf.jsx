import { useState } from 'react'
import Tombol from '../ui/Tombol.jsx'
import { eksporPdf } from '../../services/pdf.js'

export default function TombolPdf({ siapkan, kosong }) {
  const [tahap, setTahap] = useState('diam')
  const [pesan, setPesan] = useState('')

  async function ekspor() {
    setPesan('')
    if (kosong) {
      setPesan('Belum ada penjualan untuk dianalisa.')
      return
    }
    setTahap('menyiapkan')
    try {
      await eksporPdf(siapkan())
    } catch {
      setPesan('Berkas PDF belum bisa dibuat. Coba lagi sebentar.')
    }
    setTahap('diam')
  }

  return (
    <div className="ekspor">
      <Tombol
        ikon="unduh"
        onClick={ekspor}
        disabled={tahap === 'menyiapkan'}
        aria-busy={tahap === 'menyiapkan'}
      >
        {tahap === 'menyiapkan' ? 'Menyiapkan...' : 'Ekspor ke PDF'}
      </Tombol>
      <p className="ekspor-pesan" role="status" aria-live="polite">
        {pesan}
      </p>
    </div>
  )
}
