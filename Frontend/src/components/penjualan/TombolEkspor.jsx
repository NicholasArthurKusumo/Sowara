import { useState } from 'react'
import Tombol from '../ui/Tombol.jsx'
import { penjualanStore } from '../../store/index.js'
import { eksporPenjualan } from '../../services/ekspor.js'
import { useStore } from '../../store/buatStore.js'

export default function TombolEkspor() {
  const penjualan = useStore(penjualanStore)
  const [tahap, setTahap] = useState('diam')
  const [pesan, setPesan] = useState('')

  async function ekspor() {
    setPesan('')
    if (penjualan.length === 0) {
      setPesan('Belum ada penjualan untuk diekspor.')
      return
    }
    setTahap('menyiapkan')
    try {
      await eksporPenjualan(penjualan)
    } catch {
      setPesan('Berkas Excel belum bisa dibuat. Coba lagi sebentar.')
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
        {tahap === 'menyiapkan' ? 'Menyiapkan...' : 'Ekspor ke Excel'}
      </Tombol>
      <p className="ekspor-pesan" role="status" aria-live="polite">
        {pesan}
      </p>
    </div>
  )
}
