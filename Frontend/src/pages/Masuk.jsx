import { useState } from 'react'
import Input from '../components/ui/Input.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { Tautan, pindah } from '../lib/router.jsx'
import { masuk } from '../services/auth.js'
import { warungStore } from '../store/index.js'

export default function Masuk() {
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)

  async function kirim(event) {
    event.preventDefault()
    setSibuk(true)
    const hasil = await masuk({ email, sandi })
    setSibuk(false)
    if (hasil.galat) {
      setGalat(hasil.galat)
      return
    }
    pindah(warungStore.ambil().onboardingSelesai ? '/beranda' : '/onboarding/warung', { ganti: true })
  }

  return (
    <div className="halaman-tengah">
      <form className="form-kartu kaca" onSubmit={kirim} noValidate>
        <h1>Masuk</h1>
        <Input label="Email" type="email" ikon="surel" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Kata sandi" type="password" ikon="gembok" autoComplete="current-password" value={sandi} onChange={(e) => setSandi(e.target.value)} galat={galat} />
        <Tombol varian="primer" penuh type="submit" disabled={sibuk}>
          Masuk
        </Tombol>
        <p>
          Belum punya akun? <Tautan ke="/daftar" className="tautan">Daftar</Tautan>
        </p>
      </form>
    </div>
  )
}
