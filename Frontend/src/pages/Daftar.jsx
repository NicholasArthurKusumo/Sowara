import { useEffect, useRef, useState } from 'react'
import { BarisKunci, RuasAuth, Tahapan, TombolGoogle } from '../components/akun/Auth.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { GalatForm, IsiTombol } from '../components/ui/Status.jsx'
import { Tautan, pindah } from '../lib/router.jsx'
import { POLA_EMAIL, alasanDaftar } from '../lib/kunci.js'
import { PESAN_SUKSES_DAFTAR, jalankanAmanAsync } from '../lib/status.js'
import { umumkan, useStagger } from '../lib/useStatus.js'
import { daftar, daftarGoogle } from '../services/auth.js'

const URUTAN = '.au-kepala, .au-sub, .au-tahap, .au-ruas, .au-aksi > *'

export default function Daftar() {
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)
  const [galatUmum, setGalatUmum] = useState(false)
  const formRef = useRef(null)
  const alasan = alasanDaftar({ email, sandi })
  useStagger(formRef, URUTAN)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  async function kirim(event) {
    event.preventDefault()
    if (sibuk) return
    const baru = {}
    if (!email.trim()) baru.email = 'Isi email dulu.'
    else if (!POLA_EMAIL.test(email.trim())) baru.email = 'Format email belum benar. Contoh: nama@email.com'
    if (!sandi) baru.sandi = 'Isi kata sandi dulu.'
    else if (sandi.length < 8) baru.sandi = 'Kata sandi minimal 8 karakter.'
    setGalat(baru)
    setGalatUmum(false)
    if (Object.keys(baru).length) return
    setSibuk(true)
    const hasil = await jalankanAmanAsync(() => daftar({ nama: email.trim().split('@')[0], email, sandi }))
    setSibuk(false)
    tanganiHasil(hasil)
  }

  function tanganiHasil(hasil) {
    if (hasil.galat) {
      setGalatUmum(true)
      return
    }
    if (hasil.nilai.galat) {
      setGalat({ [hasil.nilai.galat.kolom]: hasil.nilai.galat.pesan })
      return
    }
    if (hasil.nilai.lanjut) {
      pindah(hasil.nilai.tujuan, { ganti: true })
      return
    }
    umumkan(PESAN_SUKSES_DAFTAR)
    pindah('/onboarding/warung', { ganti: true })
  }

  async function lanjutGoogle() {
    if (sibuk) return
    setSibuk(true)
    setGalat({})
    setGalatUmum(false)
    const hasil = await jalankanAmanAsync(() => daftarGoogle())
    setSibuk(false)
    tanganiHasil(hasil)
  }

  return (
    <form ref={formRef} className="au-blok" onSubmit={kirim} noValidate aria-busy={sibuk}>
      <div className="au-kepala">
        <BackButton dari="/daftar" />
        <h1 className="au-judul">DAFTAR</h1>
      </div>
      <p className="au-sub">Buat akun untuk warungmu. Hanya butuh satu menit.</p>
      <Tahapan aktif={1} />
      <div className="au-form">
        <RuasAuth label="Email" type="email" autoComplete="email" placeholder="Masukkan Email" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat.email} />
        <RuasAuth
          label="Kata Sandi"
          type="password"
          matamata
          autoComplete="new-password"
          placeholder="Masukkan Kata Sandi"
          value={sandi}
          onChange={(e) => setSandi(e.target.value)}
          galat={galat.sandi}
        />
      </div>
      {galatUmum ? <GalatForm onUlang={() => formRef.current?.requestSubmit()} /> : null}
      <div className="au-aksi">
        <BarisKunci id="alasan-daftar" teks={alasan}>
          <button type="submit" className="au-tombol" disabled={sibuk} aria-disabled={alasan ? 'true' : undefined} aria-describedby={alasan ? 'alasan-daftar' : undefined}>
            <IsiTombol sibuk={sibuk}>Daftarkan Akun</IsiTombol>
          </button>
        </BarisKunci>
        <p className="au-atau">atau</p>
        <TombolGoogle onKlik={lanjutGoogle} sibuk={sibuk} />
        <p className="au-alih">
          Sudah punya akun? <Tautan ke="/masuk">Masuk sekarang</Tautan>
        </p>
      </div>
    </form>
  )
}
