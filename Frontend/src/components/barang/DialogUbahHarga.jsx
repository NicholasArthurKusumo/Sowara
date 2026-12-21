import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Input from '../ui/Input.jsx'
import { GalatForm, IsiTombol } from '../ui/Status.jsx'
import { uraiAngka } from '../../lib/format.js'

const teks = (nilai) => (nilai === null || nilai === undefined ? '' : String(nilai))

function periksa(nilai, wajib) {
  const bersih = String(nilai).trim()
  if (bersih === '') return wajib ? 'Wajib diisi.' : null
  const angka = uraiAngka(bersih)
  if (Number.isNaN(angka) || !Number.isInteger(angka)) return 'Isi angka bulat 0 atau lebih, misalnya 15000.'
  return null
}

export default function DialogUbahHarga({ barang, onSimpan, onTutup }) {
  const [harga, setHarga] = useState(teks(barang.harga))
  const [hargaBeli, setHargaBeli] = useState(teks(barang.hargaBeli))
  const [galat, setGalat] = useState({})
  const [sibuk, setSibuk] = useState(false)
  const [galatServer, setGalatServer] = useState('')

  async function simpan(event) {
    event?.preventDefault()
    if (sibuk) return
    const baru = { harga: periksa(harga, true), hargaBeli: periksa(hargaBeli, false) }
    setGalat(baru)
    if (baru.harga || baru.hargaBeli) return
    setGalatServer('')
    setSibuk(true)
    try {
      await onSimpan({
        harga: uraiAngka(harga),
        hargaBeli: hargaBeli.trim() === '' ? null : uraiAngka(hargaBeli),
      })
    } catch (e) {
      setGalatServer(e.message)
      setSibuk(false)
    }
  }

  return (
    <Dialog
      terbuka
      onTutup={sibuk ? () => {} : onTutup}
      judul={`Ubah harga ${barang.label}`}
      kaki={
        <div className="kelompok-tombol">
          <Tombol varian="primer" disabled={sibuk} aria-busy={sibuk} onClick={simpan}>
            <IsiTombol sibuk={sibuk}>Simpan harga</IsiTombol>
          </Tombol>
          <Tombol varian="teks" disabled={sibuk} onClick={onTutup}>
            Batal
          </Tombol>
        </div>
      }
    >
      <form onSubmit={simpan} noValidate>
        <Input
          label={`Harga jual per ${barang.satuan} (Rp)`}
          inputMode="numeric"
          value={harga}
          galat={galat.harga}
          disabled={sibuk}
          data-fokus=""
          onChange={(e) => setHarga(e.target.value)}
        />
        <Input
          label={`Harga beli per ${barang.satuan} (Rp)`}
          inputMode="numeric"
          value={hargaBeli}
          galat={galat.hargaBeli}
          bantuan="Boleh dikosongkan bila belum tahu."
          disabled={sibuk}
          onChange={(e) => setHargaBeli(e.target.value)}
        />
        <button type="submit" hidden />
      </form>
      {galatServer ? <GalatForm pesan={galatServer} onUlang={simpan} /> : null}
    </Dialog>
  )
}
