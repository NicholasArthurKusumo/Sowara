import { useRef, useState } from 'react'
import Tombol from '../components/ui/Tombol.jsx'
import DialogHapusData from '../components/pengaturan/DialogHapusData.jsx'
import DialogHapusAkun from '../components/pengaturan/DialogHapusAkun.jsx'
import { keluar } from '../services/auth.js'
import { akunStore, sesiStore, warungStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'
import { pindah } from '../lib/router.jsx'

export default function Pengaturan() {
  const sesi = useStore(sesiStore)
  const akunSemua = useStore(akunStore)
  const warung = useStore(warungStore)
  const akun = akunSemua.find((a) => a.id === sesi?.akunId)
  const [dialog, setDialog] = useState(null)
  const pemicuData = useRef(null)
  const pemicuAkun = useRef(null)

  function tutup() {
    const pemicu = dialog === 'data' ? pemicuData : pemicuAkun
    setDialog(null)
    requestAnimationFrame(() => pemicu.current?.focus())
  }

  return (
    <div className="pengaturan">
      <header className="pengaturan-kepala">
        <h1>Pengaturan</h1>
        <p>Atur akun dan data warungmu.</p>
      </header>

      <section className="pengaturan-bagian" aria-labelledby="judul-akun">
        <h2 id="judul-akun">Akun</h2>
        <p className="pengaturan-nama">{akun?.nama}</p>
        <p className="pengaturan-surel">{akun?.email}</p>
        <Tombol
          ikon="keluar"
          onClick={() => {
            keluar()
            pindah('/masuk')
          }}
        >
          Keluar
        </Tombol>
      </section>

      <section className="pengaturan-bagian" aria-labelledby="judul-data">
        <h2 id="judul-data">Data warung</h2>
        <p>Menghapus semua barang, catatan, penjualan, dan perkiraan di warung ini. Akunmu tetap ada.</p>
        <Tombol varian="bahaya" ref={pemicuData} onClick={() => setDialog('data')}>
          Hapus data warung
        </Tombol>
      </section>

      <section className="pengaturan-bagian" aria-labelledby="judul-hapus-akun">
        <h2 id="judul-hapus-akun">Hapus akun</h2>
        <p>Menghapus akunmu dan semua data warung. Tidak bisa dibatalkan.</p>
        <Tombol varian="bahaya" ref={pemicuAkun} onClick={() => setDialog('akun')}>
          Hapus akun
        </Tombol>
      </section>

      {dialog === 'data' ? <DialogHapusData nama={warung.nama} onBatal={tutup} /> : null}
      {dialog === 'akun' ? <DialogHapusAkun onBatal={tutup} /> : null}
    </div>
  )
}
