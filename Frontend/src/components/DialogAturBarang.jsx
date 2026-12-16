import { useId, useState } from 'react'
import Dialog from './ui/Dialog.jsx'
import Tombol from './ui/Tombol.jsx'
import Input from './ui/Input.jsx'
import KartuBarang from './KartuBarang.jsx'
import { useDaftarBarang } from '../services/barang.js'
import { uraiAngka } from '../lib/format.js'

const JENIS = [
  { nilai: 'terjual', label: 'Terjual' },
  { nilai: 'masuk', label: 'Masuk' },
  { nilai: 'habis', label: 'Stok habis' },
]

function Formulir({ awal, onTutup, onSimpan }) {
  const daftar = useDaftarBarang()
  const jenisId = useId()
  const [barangId, setBarangId] = useState(awal.barangId ?? null)
  const [jumlah, setJumlah] = useState(awal.jumlah == null ? '' : String(awal.jumlah).replace('.', ','))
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
    const angka = uraiAngka(jumlah)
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
  const [stok, setStok] = useState(String(awal.stok ?? 0).replace('.', ','))
  const [galat, setGalat] = useState({})

  function simpan(event) {
    event.preventDefault()
    const baru = {}
    if (!satuan.trim()) baru.satuan = 'Isi satuannya dulu.'
    if (!(angkaDari(harga) >= 0)) baru.harga = 'Harga harus berupa angka.'
    if (!(uraiAngka(stok) >= 0)) baru.stok = 'Stok harus berupa angka.'
    setGalat(baru)
    if (Object.keys(baru).length) return
    onSimpan({
      satuan: satuan.trim(),
      harga: angkaDari(harga),
      stok: uraiAngka(stok),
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

function FormulirOnboarding({ awal, onTutup, onSimpan, onHapus }) {
  const [satuan, setSatuan] = useState(awal.satuan ?? '')
  const [isiPerDus, setIsiPerDus] = useState(awal.isiPerDus ? String(awal.isiPerDus) : '')
  const [harga, setHarga] = useState(awal.harga ? String(awal.harga) : '')
  const [stok, setStok] = useState(awal.stok ? String(awal.stok).replace('.', ',') : '')
  const [galat, setGalat] = useState({})

  function simpan(event) {
    event.preventDefault()
    const angkaHarga = angkaDari(harga.replace(/rp|\s/gi, ''))
    const angkaStok = stok.trim() ? uraiAngka(stok) : 0
    const dus = isiPerDus.trim() ? parseInt(isiPerDus, 10) : null
    const baru = {}
    if (!satuan.trim()) baru.satuan = 'Isi satuannya dulu.'
    if (dus !== null && !(dus > 0)) baru.dus = 'Isi per dus harus berupa angka.'
    if (!(angkaHarga >= 0)) baru.harga = 'Harga harus berupa angka.'
    if (!(angkaStok >= 0)) baru.stok = 'Stok harus berupa angka.'
    setGalat(baru)
    if (Object.keys(baru).length) {
      const form = event.currentTarget
      requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    onSimpan({ satuan: satuan.trim(), isiPerDus: dus, harga: angkaHarga, stok: angkaStok })
  }

  return (
    <form className="form-atur" onSubmit={simpan} noValidate>
      <div className="atur-foto">
        <KartuBarang barang={{ id: awal.produkId, nama: awal.nama, foto: awal.foto }} tampilkanStok={false} tampilkanHarga={false} />
      </div>
      <p>Isi satuan dan harga supaya catatan suara cocok.</p>
      <Input label="Satuan jual" data-fokus="" value={satuan} onChange={(e) => setSatuan(e.target.value)} galat={galat.satuan} />
      <Input label="Isi per dus" placeholder="40 bungkus" value={isiPerDus} onChange={(e) => setIsiPerDus(e.target.value)} galat={galat.dus} />
      <Input label={`Harga jual per ${satuan.trim() || 'satuan'}`} inputMode="numeric" placeholder="Rp 3.500" value={harga} onChange={(e) => setHarga(e.target.value)} galat={galat.harga} />
      <Input label="Stok awal" inputMode="decimal" placeholder="120" value={stok} onChange={(e) => setStok(e.target.value)} galat={galat.stok} />
      {awal.terpilih ? (
        <Tombol varian="teks" onClick={onHapus}>
          Lepas pilihan
        </Tombol>
      ) : null}
      <div className="dialog-kaki form-atur-kaki">
        <Tombol onClick={onTutup}>Batal</Tombol>
        <Tombol varian="primer" type="submit">
          Simpan barang
        </Tombol>
      </div>
    </form>
  )
}

export default function DialogAturBarang({ terbuka, onTutup, awal, onSimpan, onHapus, judul, mode = 'catatan' }) {
  const kelola = mode === 'kelola'
  return (
    <Dialog terbuka={terbuka} onTutup={onTutup} judul={judul ?? (kelola ? 'Atur satuan dan harga' : 'Ubah catatan')}>
      {mode === 'onboarding' ? (
        <FormulirOnboarding awal={awal ?? {}} onTutup={onTutup} onSimpan={onSimpan} onHapus={onHapus} />
      ) : kelola ? (
        <FormulirKelola awal={awal ?? {}} onTutup={onTutup} onSimpan={onSimpan} />
      ) : (
        <Formulir awal={awal ?? {}} onTutup={onTutup} onSimpan={onSimpan} />
      )}
    </Dialog>
  )
}
