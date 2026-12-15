import { useId, useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import { hapusAkun } from '../../services/auth.js'

export default function DialogHapusAkun({ onBatal }) {
  const formId = useId()
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState('')
  const [proses, setProses] = useState(false)

  async function hapus(event) {
    event.preventDefault()
    if (proses) return
    setGalat('')
    setProses(true)
    const hasil = await hapusAkun(sandi)
    if (hasil.galat) {
      setGalat(hasil.galat)
      setProses(false)
      return
    }
    window.location.assign('/')
  }

  return (
    <Dialog
      terbuka
      onTutup={proses ? () => {} : onBatal}
      judul="Hapus akunmu?"
      kaki={
        <div className="kelompok-tombol">
          <Tombol type="submit" form={formId} varian="bahaya" disabled={proses}>
            {proses ? 'Memproses...' : 'Hapus akun'}
          </Tombol>
          <Tombol varian="teks" onClick={onBatal} disabled={proses}>
            Batal
          </Tombol>
        </div>
      }
    >
      <form id={formId} className="form-hapus" onSubmit={hapus} noValidate>
        <p>Masukkan kata sandi untuk melanjutkan. Semua data warung ikut terhapus.</p>
        <Input
          label="Kata sandi"
          type="password"
          value={sandi}
          onChange={(e) => setSandi(e.target.value)}
          galat={galat}
          autoComplete="current-password"
          data-fokus=""
        />
      </form>
    </Dialog>
  )
}
