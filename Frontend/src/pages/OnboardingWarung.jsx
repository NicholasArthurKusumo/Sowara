import { useEffect, useRef, useState } from 'react'
import TataAkun from '../components/akun/TataAkun.jsx'
import Indikator from '../components/akun/Indikator.jsx'
import Input from '../components/ui/Input.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { simpanWarung } from '../services/auth.js'
import { warungStore } from '../store/index.js'

export default function OnboardingWarung() {
  const awal = warungStore.ambil()
  const [nama, setNama] = useState(awal.nama)
  const [lokasi, setLokasi] = useState(awal.lokasi)
  const [galat, setGalat] = useState({})
  const formRef = useRef(null)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  function kirim(event) {
    event.preventDefault()
    const baru = {}
    if (!nama.trim()) baru.nama = 'Nama warung wajib diisi.'
    if (!lokasi.trim()) baru.lokasi = 'Kecamatan atau kota wajib diisi.'
    setGalat(baru)
    if (Object.keys(baru).length) return
    simpanWarung({ nama: nama.trim(), lokasi: lokasi.trim() })
    pindah('/onboarding/barang')
  }

  return (
    <TataAkun judul="Ceritakan sedikit tentang warungmu.">
      <form ref={formRef} className="form-kartu kaca akun-kartu" onSubmit={kirim} noValidate>
        <Indikator langkah={1} />
        <h1>Warungmu</h1>
        <p>Nama ini akan tampil di bagian atas catatan dan di file Excel.</p>
        <Input label="Nama warung" ikon="toko" placeholder="contoh: Warung Maju Jaya" value={nama} onChange={(e) => setNama(e.target.value)} galat={galat.nama} />
        <Input label="Kecamatan atau kota" ikon="lokasi" placeholder="contoh: Mauk, Tangerang" value={lokasi} onChange={(e) => setLokasi(e.target.value)} galat={galat.lokasi} />
        <Tombol varian="primer" penuh type="submit">
          Lanjut
        </Tombol>
      </form>
    </TataAkun>
  )
}
