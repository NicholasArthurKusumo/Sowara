import { useRef, useState } from 'react'
import { useOnline, useStagger, umumkan } from '../lib/useStatus.js'
import Tombol from '../components/ui/Tombol.jsx'
import Input from '../components/ui/Input.jsx'
import { GalatForm, PesanKosong } from '../components/ui/Status.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import FilterKategori from '../components/FilterKategori.jsx'
import DetailBarang from '../components/barang/DetailBarang.jsx'
import DialogKelolaBarang from '../components/barang/DialogKelolaBarang.jsx'
import DetailTambah from '../components/akun/DetailTambah.jsx'
import * as api from '../lib/apiSowara.js'
import { badanBarang, daftarkanBarang } from '../lib/barangBaru.js'
import { namaSudahAda, petakanDaftar } from '../lib/barangApi.js'
import { fotoBarang } from '../lib/fotoBarang.js'
import { PESAN_SUKSES_BARANG, PESAN_TAK_DITEMUKAN } from '../lib/status.js'
import { useMuat } from '../lib/useMuat.js'
import { normalisasi } from '../services/pencocokan.js'
import { labelKategori } from '../services/daftarBarang.js'
import { cariKatalog } from '../services/katalog.js'
import { tampilkan } from '../store/notifikasi.js'

const URUTAN = ':scope > :not(dialog):not([aria-hidden])'
const KOSONG = []

export default function Barang() {
  const muat = useMuat((sinyal) => api.daftarBarang(sinyal).then(petakanDaftar))
  const online = useOnline()
  const daftar = muat.data ?? KOSONG
  const [cari, setCari] = useState('')
  const [dipilih, setDipilih] = useState(null)
  const [kategori, setKategori] = useState(null)
  const [pilihBaru, setPilihBaru] = useState(false)
  const [baru, setBaru] = useState(null)
  const akar = useRef(null)
  const memuat = !muat.siap
  useStagger(akar, URUTAN, 'layar', memuat)

  const kata = normalisasi(cari)
  const tampil = daftar.filter((b) => {
    if (kategori && !b.kategori.includes(kategori)) return false
    if (!(daftar.length > 12 && kata.length)) return true
    const nama = normalisasi([b.label, ...b.kategori.map(labelKategori)].join(' ')).join(' ')
    return kata.every((x) => nama.includes(x))
  })
  const aktif = daftar.find((b) => b.id === dipilih) ?? null

  async function ubahHarga(barang, data) {
    await api.ubahBarang(barang.id, data)
    muat.ulang(true)
    tampilkan({ judul: `Harga ${barang.label} sudah diperbarui.`, durasi: 4000 })
  }

  if (baru) {
    const katalog = cariKatalog(baru)
    return (
      <DetailTambah
        key={katalog.produkId}
        katalog={{ ...katalog, foto: fotoBarang(katalog.nama)?.header ?? katalog.foto }}
        awalIsian={[]}
        halangan={online ? null : 'Butuh internet untuk menambah barang.'}
        onKirim={async (isian) => {
          await daftarkanBarang(badanBarang(katalog, isian), api)
          muat.ulang(true)
          umumkan(PESAN_SUKSES_BARANG)
          setBaru(null)
        }}
        onSelesai={() => {}}
        onBatal={() => setBaru(null)}
      />
    )
  }

  return (
    <div className="barang" ref={akar}>
      <header className="pembuka">
        <h1 className="pembuka-judul" aria-label="Daftar barang">
          <span aria-hidden="true">Barang</span>
        </h1>
        <div className="pembuka-bawah">
          <p>Barang di warungmu dan stoknya. Ketuk barang untuk melihat detailnya.</p>
          <Tombol varian="primer" onClick={() => setPilihBaru(true)}>
            Tambah barang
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
      ) : muat.galat ? (
        <GalatForm pesan={muat.galat} onUlang={() => muat.ulang()} />
      ) : daftar.length === 0 ? (
        <div className="antrean-kosong padat">
          <h2>Belum ada barang</h2>
          <p>Tambahkan barang yang kamu jual supaya suaramu bisa dicatat.</p>
          <Tombol varian="primer" onClick={() => setPilihBaru(true)}>
            Tambah barang
          </Tombol>
        </div>
      ) : (
        <>
          {tampil.length === 0 ? <PesanKosong pesan={PESAN_TAK_DITEMUKAN} /> : null}
          <ul className="grid-barang">
          {tampil.map((b) => (
            <li key={b.id}>
              <KartuBarang barang={b} lepas tampilkanHarga onPilih={setDipilih} />
            </li>
          ))}
          </ul>
        </>
      )}

      {aktif ? <DetailBarang key={aktif.id} barang={aktif} onUbahHarga={ubahHarga} onTutup={() => setDipilih(null)} /> : null}
      {pilihBaru ? (
        <DialogKelolaBarang
          namaAda={(nama) => namaSudahAda(daftar, nama)}
          onBatal={() => setPilihBaru(false)}
          onPilih={(produkId) => {
            setPilihBaru(false)
            setBaru(produkId)
          }}
        />
      ) : null}
    </div>
  )
}
