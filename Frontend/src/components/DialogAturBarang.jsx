import { useId, useState } from 'react'
import Dialog from './ui/Dialog.jsx'
import Tombol from './ui/Tombol.jsx'
import Input from './ui/Input.jsx'
import KartuBarang from './KartuBarang.jsx'
import { barangStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

const JENIS = [
  { nilai: 'terjual', label: 'Terjual' },
  { nilai: 'masuk', label: 'Masuk' },
  { nilai: 'habis', label: 'Stok habis' },
]

function Formulir({ awal, onTutup, onSimpan }) {
  const daftar = useStore(barangStore)
  const jenisId = useId()
  const [barangId, setBarangId] = useState(awal.barangId ?? null)
  const [jumlah, setJumlah] = useState(awal.jumlah == null ? '' : String(awal.jumlah))
  const [jenis, setJenis] = useState(
    awal.jenis === 'ubah_jumlah' ? 'terjual' : (awal.jenis ?? 'terjual'),
  )
  const [galat, setGalat] = useState('')

  function simpan(event) {
    event.preventDefault()
    if (!barangId) {
      setGalat('Pilih barang dulu.')
      return
    }
    const angka = Number(String(jumlah).replace(',', '.'))
    if (jenis !== 'habis' && !(angka > 0)) {
      setGalat('Isi jumlah lebih dari 0.')
      return
    }
    onSimpan({ barangId, jumlah: jenis === 'habis' ? 0 : angka, jenis })
  }

  return (
    <form className="form-atur" onSubmit={simpan} noValidate>
      <fieldset className="form-atur-barang">
        <legend className="isian-label">Barang</legend>
        <div className="daftar-kartu" role="group" aria-label="Barang">
          {daftar.map((barang) => (
            <KartuBarang
              key={barang.id}
              barang={barang}
              terpilih={barang.id === barangId}
              onPilih={(id) => {
                setBarangId(id)
                setGalat('')
              }}
            />
          ))}
        </div>
      </fieldset>
      <div className="isian">
        <label className="isian-label" htmlFor={jenisId}>
          Jenis catatan
        </label>
        <select
          id={jenisId}
          className="isian-kontrol"
          value={jenis}
          onChange={(event) => setJenis(event.target.value)}
        >
          {JENIS.map((j) => (
            <option key={j.nilai} value={j.nilai}>
              {j.label}
            </option>
          ))}
        </select>
      </div>
      {jenis === 'habis' ? null : (
        <Input
          label="Jumlah"
          type="text"
          inputMode="decimal"
          value={jumlah}
          onChange={(event) => {
            setJumlah(event.target.value)
            setGalat('')
          }}
          galat={galat}
        />
      )}
      {jenis === 'habis' && galat ? (
        <p className="isian-galat" role="alert">
          {galat}
        </p>
      ) : null}
      <div className="dialog-kaki form-atur-kaki">
        <Tombol onClick={onTutup}>Batal</Tombol>
        <Tombol varian="primer" type="submit">
          Simpan
        </Tombol>
      </div>
    </form>
  )
}

function angkaDari(teks) {
  return Number(String(teks).replace(/\./g, '').replace(',', '.'))
}

function FormulirKelola({ awal, onTutup, onSimpan }) {
  const [satuan, setSatuan] = useState(awal.satuan ?? '')
  const [harga, setHarga] = useState(String(awal.harga ?? 0))
  const [stok, setStok] = useState(String(awal.stok ?? 0))
  const [galat, setGalat] = useState({})

  function simpan(event) {
    event.preventDefault()
    const baru = {}
    if (!satuan.trim()) baru.satuan = 'Isi satuannya dulu.'
    if (!(angkaDari(harga) >= 0)) baru.harga = 'Harga harus berupa angka.'
    if (!(Number(String(stok).replace(',', '.')) >= 0)) baru.stok = 'Stok harus berupa angka.'
    setGalat(baru)
    if (Object.keys(baru).length) return
    onSimpan({
      satuan: satuan.trim(),
      harga: angkaDari(harga),
      stok: Number(String(stok).replace(',', '.')),
    })
  }

  return (
    <form className="form-atur" onSubmit={simpan} noValidate>
      <Input label="Satuan" value={satuan} onChange={(e) => setSatuan(e.target.value)} galat={galat.satuan} />
      <Input label="Harga (Rp)" inputMode="numeric" value={harga} onChange={(e) => setHarga(e.target.value)} galat={galat.harga} />
      <Input label="Stok sekarang" inputMode="decimal" value={stok} onChange={(e) => setStok(e.target.value)} galat={galat.stok} />
      <div className="dialog-kaki form-atur-kaki">
        <Tombol onClick={onTutup}>Batal</Tombol>
        <Tombol varian="primer" type="submit">
          Simpan
        </Tombol>
      </div>
    </form>
  )
}

export default function DialogAturBarang({ terbuka, onTutup, awal, onSimpan, judul, mode = 'catatan' }) {
  const kelola = mode === 'kelola'
  return (
    <Dialog terbuka={terbuka} onTutup={onTutup} judul={judul ?? (kelola ? 'Atur satuan dan harga' : 'Ubah catatan')}>
      {kelola ? (
        <FormulirKelola awal={awal ?? {}} onTutup={onTutup} onSimpan={onSimpan} />
      ) : (
        <Formulir awal={awal ?? {}} onTutup={onTutup} onSimpan={onSimpan} />
      )}
    </Dialog>
  )
}
