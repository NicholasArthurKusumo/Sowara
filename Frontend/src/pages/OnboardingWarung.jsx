import { useEffect, useRef, useState } from 'react'
import { BarisKunci, RuasAuth, Tahapan } from '../components/akun/Auth.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { GalatForm, IsiTombol } from '../components/ui/Status.jsx'
import { pindah } from '../lib/router.jsx'
import { alasanWarung } from '../lib/kunci.js'
import { jalankanAmanAsync } from '../lib/status.js'
import { useStagger } from '../lib/useStatus.js'
import { keluar, simpanWarung, ubahNamaAkun } from '../services/auth.js'
import { warungStore } from '../store/index.js'

const URUTAN = '.au-kepala, .au-sub, .au-tahap, .au-ruas, .au-aksi > *'

export default function OnboardingWarung() {
  const awal = warungStore.ambil()
  const [nama, setNama] = useState(awal.nama)
  const [lokasi, setLokasi] = useState(awal.lokasi)
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)
  const [galatUmum, setGalatUmum] = useState(false)
  const formRef = useRef(null)
  const alasan = alasanWarung({ nama, lokasi })
  useStagger(formRef, URUTAN)

  useEffect(() => {
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  async function kirim(event) {
    event.preventDefault()
    if (sibuk) return
    const baru = {}
    if (!nama.trim()) baru.nama = 'Nama toko wajib diisi.'
    if (!lokasi.trim()) baru.lokasi = 'Alamat toko wajib diisi.'
    setGalat(baru)
    setGalatUmum(false)
    if (Object.keys(baru).length) return
    setSibuk(true)
    const hasil = await jalankanAmanAsync(async () => {
      simpanWarung({ nama: nama.trim(), lokasi: lokasi.trim() })
      ubahNamaAkun(nama)
    })
    setSibuk(false)
    if (hasil.galat) {
      setGalatUmum(true)
      return
    }
    pindah('/onboarding/barang')
  }

  function simpanDraf() {
    simpanWarung({ nama: nama.trim(), lokasi: lokasi.trim() })
    keluar()
  }

  return (
    <form ref={formRef} className="au-blok" onSubmit={kirim} noValidate aria-busy={sibuk}>
      <div className="au-kepala">
        <BackButton dari="/onboarding/warung" sebelum={simpanDraf} />
        <h1 className="au-judul">DAFTAR</h1>
      </div>
      <p className="au-sub">Buat akun untuk warungmu. Hanya butuh satu menit.</p>
      <Tahapan aktif={2} />
      <div className="au-form">
        <RuasAuth label="Nama Toko" autoComplete="organization" placeholder="Masukkan Nama Toko" value={nama} onChange={(e) => setNama(e.target.value)} galat={galat.nama} />
        <RuasAuth label="Alamat Toko" autoComplete="street-address" placeholder="Masukkan Alamat Toko" value={lokasi} onChange={(e) => setLokasi(e.target.value)} galat={galat.lokasi} />
      </div>
      {galatUmum ? <GalatForm onUlang={() => formRef.current?.requestSubmit()} /> : null}
      <div className="au-aksi">
        <BarisKunci id="alasan-warung" teks={alasan}>
          <button type="submit" className="au-tombol" disabled={sibuk} aria-disabled={alasan ? 'true' : undefined} aria-describedby={alasan ? 'alasan-warung' : undefined}>
            <IsiTombol sibuk={sibuk}>Lanjutkan</IsiTombol>
          </button>
        </BarisKunci>
      </div>
    </form>
  )
}
