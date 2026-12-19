import { useEffect, useRef, useState } from 'react'
import { useStagger } from '../lib/useStatus.js'
import Tombol from '../components/ui/Tombol.jsx'
import Input from '../components/ui/Input.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import FilterKategori from '../components/FilterKategori.jsx'
import DetailBarang from '../components/barang/DetailBarang.jsx'
import DialogKelolaBarang from '../components/barang/DialogKelolaBarang.jsx'
import { penjualanStore } from '../store/index.js'
import { terapkanKelola, useDaftarBarang } from '../services/barang.js'
import { normalisasi } from '../services/pencocokan.js'
import { labelKategori } from '../services/daftarBarang.js'
import { tampilkan } from '../store/notifikasi.js'
import { useStore } from '../store/buatStore.js'

const URUTAN = ':scope > :not(dialog):not([aria-hidden])'

export default function Barang() {
  const daftar = useDaftarBarang()
  const penjualan = useStore(penjualanStore)
  const [cari, setCari] = useState('')
  const [dipilih, setDipilih] = useState(null)
  const [kategori, setKategori] = useState(null)
  const [kelola, setKelola] = useState(false)
  const [memuat, setMemuat] = useState(true)
  const akar = useRef(null)
  useStagger(akar, URUTAN, 'layar', memuat)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMemuat(false))
    return () => cancelAnimationFrame(id)
  }, [])

  const kata = normalisasi(cari)
  const tampil = daftar.filter((b) => {
    if (kategori && !b.kategori.includes(kategori)) return false
    if (!(daftar.length > 12 && kata.length)) return true
    const nama = normalisasi([b.label, ...b.kategori.map(labelKategori)].join(' ')).join(' ')
    return kata.every((x) => nama.includes(x))
  })
  const aktif = daftar.find((b) => b.id === dipilih) ?? null

  function simpanKelola(ids) {
    const { ditambah } = terapkanKelola(ids)
    setKelola(false)
    tampilkan({
      judul: 'Daftar barang sudah diperbarui.',
      isi: ditambah > 0 ? 'Isi harga dan stok barang baru lewat detail barangnya.' : undefined,
      durasi: 6000,
    })
  }

  return (
    <div className="barang" ref={akar}>
      <header className="pembuka">
        <h1 className="pembuka-judul" aria-label="Daftar barang">
          <span aria-hidden="true">Barang</span>
        </h1>
        <div className="pembuka-bawah">
          <p>Barang di warungmu dan stoknya. Ketuk barang untuk melihat detailnya.</p>
          <Tombol varian="primer" onClick={() => setKelola(true)}>
            Kelola barang
          </Tombol>
        </div>
      </header>

      {daftar.length > 12 ? (
        <Input label="Cari barang" ikon="cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} />
      ) : null}

      {daftar.length > 0 ? <FilterKategori nilai={kategori} onUbah={setKategori} /> : null}

      {memuat ? (
        <ul className="grid-barang" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="kerangka-kartu padat" />
          ))}
        </ul>
      ) : daftar.length === 0 ? (
        <div className="antrean-kosong padat">
          <h2>Belum ada barang</h2>
          <p>Tambahkan barang yang kamu jual supaya suaramu bisa dicatat.</p>
          <Tombol varian="primer" onClick={() => setKelola(true)}>
            Kelola barang
          </Tombol>
        </div>
      ) : (
        <ul className="grid-barang">
          {tampil.map((b) => (
            <li key={b.id}>
              <KartuBarang barang={b} lepas tampilkanHarga onPilih={setDipilih} />
            </li>
          ))}
        </ul>
      )}

      {aktif ? <DetailBarang key={aktif.id} barang={aktif} penjualan={penjualan} onTutup={() => setDipilih(null)} /> : null}
      {kelola ? (
        <DialogKelolaBarang
          barangAda={daftar.map((b) => b.id)}
          awalDicentang={daftar.map((b) => b.id)}
          onBatal={() => setKelola(false)}
          onSimpan={simpanKelola}
        />
      ) : null}
    </div>
  )
}
