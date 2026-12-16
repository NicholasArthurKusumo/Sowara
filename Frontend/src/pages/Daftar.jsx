import { useEffect, useRef, useState } from 'react'
import TataAkun from '../components/akun/TataAkun.jsx'
import Input from '../components/ui/Input.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { daftar } from '../services/auth.js'

export default function Daftar() {
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)
  const formRef = useRef(null)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  async function kirim(event) {
    event.preventDefault()
    const baru = {}
    if (!nama.trim()) baru.nama = 'Nama kamu wajib diisi.'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) baru.email = 'Format email belum benar. Contoh: nama@email.com'
    if (sandi.length < 8) baru.sandi = 'Kata sandi minimal 8 karakter.'
    setGalat(baru)
    if (Object.keys(baru).length) return
    setSibuk(true)
    const hasil = await daftar({ nama, email, sandi })
    setSibuk(false)
    if (hasil.galat) {
      setGalat({ [hasil.galat.kolom]: hasil.galat.pesan })
      return
    }
    pindah('/onboarding/warung', { ganti: true })
  }

  return (
    <TataAkun judul="Warungmu rapi, tanpa repot mengetik.">
      <form ref={formRef} className="form-kartu kaca akun-kartu" onSubmit={kirim} noValidate>
        <h1>Daftar</h1>
        <p>Buat akun untuk warungmu. Hanya butuh satu menit.</p>
        <Input label="Nama kamu" ikon="pengguna" autoComplete="name" placeholder="contoh: Bu Sari" value={nama} onChange={(e) => setNama(e.target.value)} galat={galat.nama} />
        <Input label="Email" type="email" ikon="surel" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat.email} />
        <Input label="Kata sandi" type="password" ikon="gembok" autoComplete="new-password" bantuan="Minimal 8 karakter." value={sandi} onChange={(e) => setSandi(e.target.value)} galat={galat.sandi} />
        <Tombol varian="primer" penuh type="submit" disabled={sibuk}>
          {sibuk ? 'Memproses...' : 'Daftar'}
        </Tombol>
        <div className="akun-alih">
          <span>Sudah punya akun?</span>
          <Tombol varian="teks" onClick={() => pindah('/masuk')}>
            Masuk
          </Tombol>
        </div>
      </form>
    </TataAkun>
  )
}
