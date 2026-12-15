import { useState } from 'react'
import Input from '../components/ui/Input.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { simpanWarung } from '../services/auth.js'
import { warungStore } from '../store/index.js'

export default function OnboardingWarung() {
  const awal = warungStore.ambil()
  const [nama, setNama] = useState(awal.nama)
  const [lokasi, setLokasi] = useState(awal.lokasi)
  const [galat, setGalat] = useState('')

  function kirim(event) {
    event.preventDefault()
    if (!nama.trim()) {
      setGalat('Isi nama warungmu dulu.')
      return
    }
    simpanWarung({ nama: nama.trim(), lokasi: lokasi.trim() })
    pindah('/onboarding/barang')
  }

  return (
    <div className="halaman-tengah">
      <form className="form-kartu kaca" onSubmit={kirim} noValidate>
        <h1>Warungmu</h1>
        <Input label="Nama warung" ikon="toko" value={nama} onChange={(e) => setNama(e.target.value)} galat={galat} />
        <Input label="Lokasi" value={lokasi} onChange={(e) => setLokasi(e.target.value)} />
        <Tombol varian="primer" penuh type="submit">
          Lanjut
        </Tombol>
      </form>
    </div>
  )
}
