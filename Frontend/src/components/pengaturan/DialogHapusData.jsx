import { useId, useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import { hapusDataWarung } from '../../services/auth.js'
import { pindah } from '../../lib/router.jsx'

export default function DialogHapusData({ nama, onBatal }) {
  const formId = useId()
  const [teks, setTeks] = useState('')
  const [proses, setProses] = useState(false)
  const cocok = teks === nama

  async function hapus(event) {
    event.preventDefault()
    if (!cocok || proses) return
    setProses(true)
    await Promise.resolve()
    hapusDataWarung()
    pindah('/onboarding/warung')
  }

  return (
    <Dialog
      terbuka
      onTutup={proses ? () => {} : onBatal}
      judul="Hapus semua data warung?"
      kaki={
        <div className="kelompok-tombol">
          <Tombol
            type="submit"
            form={formId}
            varian="bahaya"
            aria-disabled={!cocok || proses}
            disabled={proses}
          >
            {proses ? 'Memproses...' : 'Hapus data'}
          </Tombol>
          <Tombol varian="teks" onClick={onBatal} disabled={proses}>
            Batal
          </Tombol>
        </div>
      }
    >
      <form id={formId} className="form-hapus" onSubmit={hapus} noValidate>
        <p>
          {`Ketik nama warungmu (${nama}) untuk melanjutkan. Unduh dulu penjualanmu di halaman Catat transaksi kalau masih perlu.`}
        </p>
        <Input
          label="Nama warung"
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          autoComplete="off"
          data-fokus=""
        />
      </form>
    </Dialog>
  )
}
