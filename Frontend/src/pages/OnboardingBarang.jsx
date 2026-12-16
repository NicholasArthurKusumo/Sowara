import { useState } from 'react'
import { Logo } from '../components/akun/TataAkun.jsx'
import Indikator from '../components/akun/Indikator.jsx'
import DialogAturBarang from '../components/DialogAturBarang.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import Input from '../components/ui/Input.jsx'
import Pita from '../components/ui/Pita.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { pindah } from '../lib/router.jsx'
import { namaKategori } from '../lib/format.js'
import { simpanWarung } from '../services/auth.js'
import { hapusDariDaftar } from '../services/barang.js'
import { KATALOG } from '../services/katalog.js'
import { normalisasi } from '../services/pencocokan.js'
import { barangStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

export default function OnboardingBarang() {
  const barang = useStore(barangStore)
  const [cari, setCari] = useState('')
  const [atur, setAtur] = useState(null)
  const [kurang, setKurang] = useState(false)
  const dipilih = new Map(barang.map((b) => [b.produkId, b]))

  const kata = normalisasi(cari)
  const tampil = KATALOG.filter((k) => {
    const nama = normalisasi(k.nama).join(' ')
    return kata.every((x) => nama.includes(x))
  })
  const kelompok = tampil.reduce((peta, k) => peta.set(k.kategori, [...(peta.get(k.kategori) ?? []), k]), new Map())

  function selesai() {
    if (!barang.length) {
      setKurang(true)
      return
    }
    simpanWarung({ onboardingSelesai: true })
    pindah('/beranda')
  }

  function simpan(isian) {
    const item = { id: atur?.produkId, produkId: atur?.produkId, ...isian }
    barangStore.ubah((daftar) =>
      dipilih.has(item.produkId)
        ? daftar.map((b) => (b.produkId === item.produkId ? { ...b, ...isian } : b))
        : [...daftar, item],
    )
    setKurang(false)
    setAtur(null)
  }

  return (
    <main className="pilih">
      <header className="pilih-kepala">
        <Logo />
        <Indikator langkah={2} />
      </header>
      <p>Ketuk barang untuk memilih. Kamu bisa menambah atau mengubahnya nanti di menu Daftar barang.</p>
      <Input label="Cari barang" ikon="cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} />
      <h1 className="pilih-judul">Barang apa yang kamu jual?</h1>
      <div className="pilih-daftar">
        {[...kelompok].map(([kategori, isi]) => (
          <section key={kategori} aria-label={namaKategori(kategori)}>
            <h2>{namaKategori(kategori)}</h2>
            <ul className="pilih-grid">
              {isi.map((k) => (
                <li key={k.produkId}>
                  <KartuBarang
                    barang={{ id: k.produkId, nama: k.nama, foto: k.foto, satuan: k.satuan }}
                    terpilih={dipilih.has(k.produkId)}
                    keterangan={`Per ${dipilih.get(k.produkId)?.satuan ?? k.satuan}`}
                    tampilkanStok={false}
                    tampilkanHarga={false}
                    onPilih={() => setAtur(k)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="pilih-bawah">
        {kurang ? (
          <Pita nada="emas" ikon="peringatan" genting>
            Pilih minimal satu barang dulu.
          </Pita>
        ) : null}
        <p className="pilih-jumlah angka" role="status">
          {barang.length} barang dipilih
        </p>
        <div className="pilih-dock kaca">
          <Tombol onClick={() => pindah('/onboarding/warung')}>Kembali</Tombol>
          <Tombol varian="primer" onClick={selesai}>
            Simpan dan mulai
          </Tombol>
        </div>
      </div>
      <DialogAturBarang
        terbuka={atur !== null}
        mode="onboarding"
        judul={atur ? `Atur ${atur.nama}` : ''}
        awal={atur ? { ...atur, ...dipilih.get(atur.produkId), terpilih: dipilih.has(atur.produkId) } : null}
        onTutup={() => setAtur(null)}
        onSimpan={simpan}
        onHapus={() => {
          hapusDariDaftar([atur?.produkId])
          setAtur(null)
        }}
      />
    </main>
  )
}
