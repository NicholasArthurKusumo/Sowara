import { useId, useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import Ikon from '../ui/Ikon.jsx'
import { GalatForm, IsiTombol } from '../ui/Status.jsx'
import { jalankanAmanAsync } from '../../lib/status.js'
import { tutupDialogBergerak } from '../../lib/gerak.js'
import { verifikasiSandi } from '../../services/auth.js'

const TANYA = 'Apakah Kamu Yakin Melakukan Ini'

export default function DialogAksi({ isi, butuhSandi = false, bahaya = false, pesanServer = false, keteranganSandi, onKonfirmasi, onSelesai, onBatal }) {
  const formId = useId()
  const [sandi, setSandi] = useState('')
  const [galatSandi, setGalatSandi] = useState('')
  const [galatUmum, setGalatUmum] = useState(false)
  const [pesanGalat, setPesanGalat] = useState('')
  const [proses, setProses] = useState(false)

  async function kirim(event) {
    event.preventDefault()
    const dialog = event.currentTarget.closest('dialog')
    if (proses) return
    setGalatSandi('')
    setGalatUmum(false)
    setPesanGalat('')
    if (butuhSandi && !sandi) {
      setGalatSandi('Isi password dulu.')
      return
    }
    setProses(true)
    if (butuhSandi && !(await verifikasiSandi(sandi))) {
      setGalatSandi('Password saat ini tidak cocok.')
      setProses(false)
      return
    }
    const hasil = await jalankanAmanAsync(() => onKonfirmasi(sandi))
    if (hasil.galat) {
      setPesanGalat(pesanServer ? (hasil.sebab?.message ?? '') : '')
      setGalatUmum(true)
      setProses(false)
      return
    }
    tutupDialogBergerak(dialog, onSelesai)
  }

  return (
    <Dialog
      terbuka
      onTutup={proses ? () => {} : onBatal}
      judul={butuhSandi ? <>Isi Password mu <br />Sebelum Melanjutkan Tindakan</> : TANYA}
      kelas={butuhSandi ? 'dialog-aksi dialog-sandi' : 'dialog-aksi'}
      kaki={
        <div className="kelompok-tombol aksi-kaki">
          <Tombol
            type="submit"
            form={formId}
            varian={bahaya ? 'bahaya' : 'konfirmasi'}
            className="tombol-aksi"
            disabled={proses}
            aria-disabled={butuhSandi && !sandi ? 'true' : undefined}
          >
            {proses ? (
              <IsiTombol sibuk>Konfirmasi</IsiTombol>
            ) : (
              <>
                <Ikon nama="centang-tebal" ukuran={28} />
                Konfirmasi
              </>
            )}
          </Tombol>
          <Tombol varian="batal" className="tombol-aksi" onClick={(event) => tutupDialogBergerak(event.currentTarget.closest('dialog'), onBatal)} disabled={proses} data-fokus="">
            <Ikon nama="silang-tebal" ukuran={24} />
            Batal
          </Tombol>
        </div>
      }
    >
      <form id={formId} className="form-aksi" onSubmit={kirim} noValidate aria-busy={proses}>
        {butuhSandi ? (
          <Input
            label="Password saat ini"
            placeholder="Password yang kamu pakai sekarang"
            bantuan={keteranganSandi}
            type="password"
            value={sandi}
            name="sandi-saat-ini"
            onChange={(e) => {
              setSandi(e.target.value)
              if (galatSandi) setGalatSandi('')
            }}
            galat={galatSandi}
            autoComplete="off"
            data-fokus={bahaya ? undefined : ''}
          />
        ) : null}
        {butuhSandi ? <p className="aksi-tanya">{TANYA}</p> : null}
        <p className="aksi-isi">{isi}</p>
        {galatUmum ? <GalatForm pesan={pesanGalat || undefined} onUlang={() => document.getElementById(formId)?.requestSubmit()} /> : null}
      </form>
    </Dialog>
  )
}
