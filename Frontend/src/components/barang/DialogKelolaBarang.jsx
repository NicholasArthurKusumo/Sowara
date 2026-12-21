import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import Ikon from '../ui/Ikon.jsx'
import { PesanKosong } from '../ui/Status.jsx'
import FilterKategori from '../FilterKategori.jsx'
import { saringKatalog } from '../../services/daftarBarang.js'
import { PESAN_TAK_DITEMUKAN } from '../../lib/status.js'

function Foto({ item }) {
  const [gagal, setGagal] = useState(false)
  return (
    <span className="kelola-foto">
      {gagal ? null : <img src={item.foto} alt="" loading="lazy" onError={() => setGagal(true)} />}
    </span>
  )
}

export default function DialogKelolaBarang({ namaAda, onPilih, onBatal }) {
  const [cari, setCari] = useState('')
  const [kategori, setKategori] = useState(null)
  const tampil = saringKatalog(cari, kategori)

  return (
    <Dialog
      terbuka
      onTutup={onBatal}
      judul="Tambah barang"
      kelas="dialog-lebar"
      kaki={
        <div className="kelompok-tombol">
          <Tombol varian="teks" onClick={onBatal}>
            Tutup
          </Tombol>
        </div>
      }
    >
      <Input label="Cari barang" ikon="cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} />
      <FilterKategori nilai={kategori} onUbah={setKategori} />
      {tampil.length === 0 ? <PesanKosong pesan={PESAN_TAK_DITEMUKAN} /> : null}
      <ul className="kelola-daftar">
        {tampil.map((k) => {
          const ada = namaAda(k.nama)
          return (
            <li key={k.produkId} className="kelola-baris padat">
              <Foto item={k} />
              <span className="kelola-nama">{k.nama}</span>
              <button
                type="button"
                className="tombol tombol-sekunder kelola-tombol"
                disabled={ada}
                aria-label={ada ? `${k.nama}: sudah ada di daftar` : `${k.nama}: tambah ke daftar barang`}
                onClick={() => onPilih(k.produkId)}
              >
                {ada ? <Ikon nama="centang" ukuran={18} /> : null}
                {ada ? 'Sudah ada' : 'Tambah'}
              </button>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
