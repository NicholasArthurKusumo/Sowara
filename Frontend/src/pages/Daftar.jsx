import { useState } from 'react'
import Input from '../components/ui/Input.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { Tautan, pindah } from '../lib/router.jsx'
import { daftar } from '../services/auth.js'

export default function Daftar() {
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)

  async function kirim(event) {
    event.preventDefault()
    const baru = {}
    if (!nama.trim()) baru.nama = 'Isi namamu dulu.'
    if (!/^\S+@\S+\.\S+$/.test(email)) baru.email = 'Alamat email belum benar.'
    if (sandi.length < 8) baru.sandi = 'Kata sandi minimal 8 karakter.'
    setGalat(baru)
    if (Object.keys(baru).length) return
    setSibuk(true)
    const hasil = await daftar({ nama, email, sandi })
    setSibuk(false)
    if (hasil.galat) {
      setGalat({ email: hasil.galat })
      return
    }
    pindah('/onboarding/warung', { ganti: true })
  }

  return (
    <div className="halaman-tengah">
      <form className="form-kartu kaca" onSubmit={kirim} noValidate>
        <h1>Daftar</h1>
        <Input label="Nama" ikon="pengguna" autoComplete="name" value={nama} onChange={(e) => setNama(e.target.value)} galat={galat.nama} />
        <Input label="Email" type="email" ikon="surel" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat.email} />
        <Input label="Kata sandi" type="password" ikon="gembok" autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} galat={galat.sandi} />
        <Tombol varian="primer" penuh type="submit" disabled={sibuk}>
          Daftar
        </Tombol>
        <p>
          Sudah punya akun? <Tautan ke="/masuk" className="tautan">Masuk</Tautan>
        </p>
      </form>
    </div>
  )
}
