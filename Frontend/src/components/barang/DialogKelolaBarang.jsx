import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import Pita from '../ui/Pita.jsx'
import Ikon from '../ui/Ikon.jsx'
import { KATALOG } from '../../services/katalog.js'
import { normalisasi } from '../../services/pencocokan.js'
import { namaKategori } from '../../lib/format.js'

function Foto({ item }) {
  const [gagal, setGagal] = useState(false)
  return (
    <span className="kelola-foto">
      {gagal ? null : <img src={item.foto} alt="" loading="lazy" onError={() => setGagal(true)} />}
    </span>
  )
}

export default function DialogKelolaBarang({ barangAda = [], awalDicentang = [], onSimpan, onBatal }) {
  const [pilih, setPilih] = useState(() => new Set(awalDicentang))
  const [cari, setCari] = useState('')
  const ada = new Set(barangAda)

  function alih(id) {
    setPilih((sekarang) => {
      const baru = new Set(sekarang)
      if (baru.has(id)) baru.delete(id)
      else baru.add(id)
      return baru
    })
  }

  const kata = normalisasi(cari)
  const tampil = KATALOG.filter((k) => {
    const nama = normalisasi(k.nama).join(' ')
    return kata.every((x) => nama.includes(x))
  })
  const kelompok = []
  for (const k of tampil) {
    let grup = kelompok.find((g) => g.kategori === k.kategori)
    if (!grup) {
      grup = { kategori: k.kategori, isi: [] }
      kelompok.push(grup)
    }
    grup.isi.push(k)
  }

  const ditambah = KATALOG.filter((k) => pilih.has(k.produkId) && !ada.has(k.produkId)).length
  const dikurangi = KATALOG.filter((k) => !pilih.has(k.produkId) && ada.has(k.produkId)).length

  return (
    <Dialog
      terbuka
      onTutup={onBatal}
      judul="Kelola barang"
      kelas="dialog-lebar"
      kaki={
        <div className="kelola-kaki">
          <p className="kelola-ringkas">
            {ditambah} barang ditambah, {dikurangi} barang dikurangi
          </p>
          {dikurangi > 0 ? (
            <Pita nada="emas" ikon="peringatan">
              Barang yang dikurangi hilang dari daftar. Catatan penjualan lama tetap tersimpan.
            </Pita>
          ) : null}
          <div className="kelompok-tombol">
            <Tombol varian="primer" onClick={() => onSimpan([...pilih])}>
              Simpan perubahan
            </Tombol>
            <Tombol varian="teks" onClick={onBatal}>
              Batal
            </Tombol>
          </div>
        </div>
      }
    >
      <Input
        label="Cari barang"
        ikon="cari"
        type="search"
        value={cari}
        onChange={(e) => setCari(e.target.value)}
      />
      {kelompok.map((grup) => (
        <section key={grup.kategori} className="kelola-grup" aria-label={namaKategori(grup.kategori)}>
          <h3>{namaKategori(grup.kategori)}</h3>
          <ul className="kelola-daftar">
            {grup.isi.map((k) => {
              const aktif = pilih.has(k.produkId)
              return (
                <li key={k.produkId} className="kelola-baris padat">
                  <Foto item={k} />
                  <span className="kelola-nama">{k.nama}</span>
                  <button
                    type="button"
                    className="tombol tombol-sekunder kelola-tombol"
                    aria-pressed={aktif}
                    aria-label={`${k.nama}: Ada di warungmu`}
                    onClick={() => alih(k.produkId)}
                  >
                    {aktif ? <Ikon nama="centang" ukuran={18} /> : null}
                    Ada di warungmu
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Dialog>
  )
}
