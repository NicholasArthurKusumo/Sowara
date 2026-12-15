import { useState } from 'react'
import DialogKelolaBarang from '../components/barang/DialogKelolaBarang.jsx'
import { terapkanKelola } from '../services/barang.js'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { simpanWarung } from '../services/auth.js'
import { barangStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

export default function OnboardingBarang() {
  const barang = useStore(barangStore)
  const [buka, setBuka] = useState(false)

  return (
    <div className="halaman-tengah">
      <div className="form-kartu kaca">
        <h1>Barang di warungmu</h1>
        <p>{barang.length} barang di daftar.</p>
        <Tombol penuh onClick={() => setBuka(true)}>
          Pilih barang dari katalog
        </Tombol>
        <Tombol
          varian="primer"
          penuh
          onClick={() => {
            simpanWarung({ onboardingSelesai: true })
            pindah('/beranda')
          }}
        >
          Selesai
        </Tombol>
      </div>
      {buka ? (
        <DialogKelolaBarang
          barangAda={barang.map((b) => b.id)}
          awalDicentang={barang.map((b) => b.id)}
          onBatal={() => setBuka(false)}
          onSimpan={(ids) => {
            terapkanKelola(ids)
            setBuka(false)
          }}
        />
      ) : null}
    </div>
  )
}
