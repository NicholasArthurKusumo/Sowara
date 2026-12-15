import { useState } from 'react'
import Dialog from './ui/Dialog.jsx'
import Tombol from './ui/Tombol.jsx'
import { KATALOG } from '../services/katalog.js'
import { barangStore } from '../store/index.js'
import { hapusDariDaftar, tambahDariKatalog } from '../services/barang.js'
import { useStore } from '../store/buatStore.js'

function Formulir({ dicentangAwal, onTutup, onSelesai }) {
  const daftar = useStore(barangStore)
  const [pilih, setPilih] = useState(
    () => new Set([...daftar.map((b) => b.id), ...dicentangAwal]),
  )

  function alih(id) {
    setPilih((sekarang) => {
      const baru = new Set(sekarang)
      if (baru.has(id)) baru.delete(id)
      else baru.add(id)
      return baru
    })
  }

  function simpan() {
    const ada = new Set(daftar.map((b) => b.id))
    const tambah = KATALOG.map((k) => k.produkId).filter((id) => pilih.has(id) && !ada.has(id))
    const buang = daftar.filter((b) => !pilih.has(b.id)).map((b) => b.id)
    tambahDariKatalog(tambah)
    hapusDariDaftar(buang)
    onSelesai(tambah)
  }

  return (
    <>
      <ul className="daftar-centang">
        {KATALOG.map((k) => (
          <li key={k.produkId}>
            <label className="centang">
              <input
                type="checkbox"
                checked={pilih.has(k.produkId)}
                onChange={() => alih(k.produkId)}
              />
              <span>{k.nama}</span>
              <span className="centang-satuan">{k.satuan}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="dialog-kaki form-atur-kaki">
        <Tombol onClick={onTutup}>Batal</Tombol>
        <Tombol varian="primer" onClick={simpan}>
          Simpan
        </Tombol>
      </div>
    </>
  )
}

export default function DialogKelolaBarang({ terbuka, onTutup, dicentangAwal = [], onSelesai }) {
  return (
    <Dialog terbuka={terbuka} onTutup={onTutup} judul="Kelola barang">
      <Formulir dicentangAwal={dicentangAwal} onTutup={onTutup} onSelesai={onSelesai} />
    </Dialog>
  )
}
