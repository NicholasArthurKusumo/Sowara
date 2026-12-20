import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Ikon from '../ui/Ikon.jsx'

export default function DialogKelolaMerek({ judul, merek, awalDicentang, onSimpan, onBatal }) {
  const [pilih, setPilih] = useState(() => new Set(awalDicentang))

  function alih(id) {
    setPilih((sekarang) => {
      const baru = new Set(sekarang)
      if (baru.has(id)) baru.delete(id)
      else baru.add(id)
      return baru
    })
  }

  return (
    <Dialog
      terbuka
      onTutup={onBatal}
      judul={judul}
      kaki={
        <div className="kelompok-tombol">
          <Tombol varian="primer" onClick={() => onSimpan([...pilih])}>
            Simpan merek
          </Tombol>
          <Tombol varian="teks" onClick={onBatal}>
            Batal
          </Tombol>
        </div>
      }
    >
      <ul className="kelola-daftar">
        {merek.map((m) => {
          const aktif = pilih.has(m.merekId)
          return (
            <li key={m.merekId} className="kelola-baris padat">
              <span className="kelola-nama">{m.nama}</span>
              <button
                type="button"
                className="tombol tombol-sekunder kelola-tombol"
                aria-pressed={aktif}
                aria-label={`${m.nama}: Dijual di warungmu`}
                onClick={() => alih(m.merekId)}
              >
                {aktif ? <Ikon nama="centang" ukuran={18} /> : null}
                Dijual di warungmu
              </button>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
