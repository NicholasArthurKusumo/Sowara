import { useEffect, useRef, useState } from 'react'
import { BarisKunci, Bingkai, RuasAuth, TombolGoogle } from '../components/akun/Auth.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { GalatForm, IsiTombol } from '../components/ui/Status.jsx'
import { Tautan, pindah } from '../lib/router.jsx'
import { alasanMasuk } from '../lib/kunci.js'
import { jalankanAmanAsync } from '../lib/status.js'
import { useStagger } from '../lib/useStatus.js'
import { masuk } from '../services/auth.js'

const URUTAN = '.au-kepala, .au-sub, .au-ruas, .au-aksi > *'

export default function Masuk() {
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)
  const [galatForm, setGalatForm] = useState(false)
  const [galatUmum, setGalatUmum] = useState(false)
  const formRef = useRef(null)
  const alasan = alasanMasuk({ email, sandi })
  useStagger(formRef, URUTAN)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  async function kirim(event) {
    event.preventDefault()
    if (sibuk) return
    const baru = {}
    if (!email.trim()) baru.email = 'Isi email dulu.'
    if (!sandi) baru.sandi = 'Isi kata sandi dulu.'
    setGalat(baru)
    setGalatForm(false)
    setGalatUmum(false)
    if (Object.keys(baru).length) return
    setSibuk(true)
    const proses = await jalankanAmanAsync(() => masuk({ email, sandi }))
    setSibuk(false)
    if (proses.galat) {
      setGalatUmum(true)
      return
    }
    const hasil = proses.nilai
    if (hasil.galat) {
      setGalat({})
      setGalatForm(true)
      formRef.current?.querySelector('input[type="email"]')?.focus()
      return
    }
    pindah(hasil.tujuan, { ganti: true })
  }

  async function lanjutGoogle() {
    setSibuk(true)
    const { muatContoh } = await import('../store/dataContoh.js')
    await muatContoh()
    pindah('/beranda', { ganti: true })
  }

  return (
    <Bingkai varian="masuk" foto="/assets/akun/warung-masuk.webp" posisi={50}>
      <form ref={formRef} className="au-blok" onSubmit={kirim} noValidate aria-busy={sibuk}>
        <div className="au-kepala">
          <BackButton dari="/masuk" />
          <h1 className="au-judul">MASUK</h1>
        </div>
        <p className="au-sub">Selamat datang kembali. Masuk untuk lanjut mencatat.</p>
        <div className="au-form">
          <RuasAuth label="Email" type="email" autoComplete="email" placeholder="Masukkan Email" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat.email} />
          <RuasAuth
            label="Kata Sandi"
            type="password"
            matamata
            autoComplete="current-password"
            placeholder="Masukkan Kata Sandi"
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
            galat={galat.sandi}
          />
        </div>
        {galatForm ? (
          <p className="au-galat au-galat-form" role="alert">
            Email atau kata sandi salah.
          </p>
        ) : null}
        {galatUmum ? <GalatForm onUlang={() => formRef.current?.requestSubmit()} /> : null}
        <div className="au-aksi">
          <BarisKunci id="alasan-masuk" teks={alasan}>
            <button type="submit" className="au-tombol" disabled={sibuk} aria-disabled={alasan ? 'true' : undefined} aria-describedby={alasan ? 'alasan-masuk' : undefined}>
              <IsiTombol sibuk={sibuk}>Masuk ke Akun</IsiTombol>
            </button>
          </BarisKunci>
          <p className="au-atau">atau</p>
          <TombolGoogle onKlik={lanjutGoogle} sibuk={sibuk} />
          <p className="au-alih">
            Belum punya akun? <Tautan ke="/daftar">Daftarkan sekarang</Tautan>
          </p>
        </div>
      </form>
    </Bingkai>
  )
}
