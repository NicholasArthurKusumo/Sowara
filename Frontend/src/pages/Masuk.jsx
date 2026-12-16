import { useEffect, useRef, useState } from 'react'
import TataAkun from '../components/akun/TataAkun.jsx'
import Input from '../components/ui/Input.jsx'
import Pita from '../components/ui/Pita.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { masuk } from '../services/auth.js'
import { warungStore } from '../store/index.js'

export default function Masuk() {
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const formRef = useRef(null)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  async function kirim(event) {
    event.preventDefault()
    setSibuk(true)
    setGalat(null)
    const hasil = await masuk({ email, sandi })
    setSibuk(false)
    if (hasil.galat) {
      setGalat(hasil.galat)
      return
    }
    pindah(warungStore.ambil().onboardingSelesai ? '/beranda' : '/onboarding/warung', { ganti: true })
  }

  return (
    <TataAkun>
      <form ref={formRef} className="form-kartu kaca akun-kartu" onSubmit={kirim} noValidate>
        <h1>Masuk</h1>
        <p>Selamat datang kembali. Masuk untuk lanjut mencatat.</p>
        {galat ? (
          <Pita nada="danger" ikon="peringatan" judul="Belum bisa masuk" genting>
            Email atau kata sandi belum cocok. Coba cek lagi.
          </Pita>
        ) : null}
        <Input label="Email" type="email" ikon="surel" autoComplete="email" placeholder="contoh: pemilik@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Kata sandi" type="password" ikon="gembok" autoComplete="current-password" value={sandi} onChange={(e) => setSandi(e.target.value)} galat={galat?.pesan} />
        <Tombol varian="primer" penuh type="submit" disabled={sibuk}>
          {sibuk ? 'Memproses...' : 'Masuk'}
        </Tombol>
        <div className="akun-alih">
          <span>Belum punya akun?</span>
          <Tombol varian="teks" onClick={() => pindah('/daftar')}>
            Daftar
          </Tombol>
        </div>
      </form>
    </TataAkun>
  )
}
