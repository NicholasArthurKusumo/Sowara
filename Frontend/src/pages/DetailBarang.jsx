import { useEffect, useRef, useState } from 'react'
import BackButton from '../components/ui/BackButton.jsx'
import Bergulir from '../components/ui/Bergulir.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import Goresan from '../components/akun/Goresan.jsx'
import { FotoKepala } from '../components/akun/DetailTambah.jsx'
import { GalatForm } from '../components/ui/Status.jsx'
import DaftarMerek from '../components/barang/DaftarMerek.jsx'
import DialogUbahHarga from '../components/barang/DialogUbahHarga.jsx'
import GrafikRiwayat from '../components/barang/GrafikRiwayat.jsx'
import StatusStok from '../components/barang/StatusStok.jsx'
import * as api from '../lib/apiSowara.js'
import { sembunyikanMerek, useMerekSembunyi } from '../lib/barangSembunyi.js'
import { formatAngka, formatRupiah, namaKategori } from '../lib/format.js'
import { pindah } from '../lib/router.jsx'
import { useDaftarBarang, usePrediksi } from '../lib/useDaftarBarang.js'
import { useMuat } from '../lib/useMuat.js'
import { DURASI_GULIR } from '../lib/gerak.js'
import { useOnline, useStagger } from '../lib/useStatus.js'
import { DESKRIPSI } from '../services/deskripsi.js'
import { tampilkan } from '../store/notifikasi.js'

function deskripsiBarang(barang) {
  const katalog = barang.katalog
  const merek = katalog ? katalog.merek.map((m) => m.nama) : []
  return (
    (barang.produkId ? DESKRIPSI[barang.produkId] : null) ??
    (katalog
      ? `${barang.nama} termasuk kategori ${katalog.kategori.map(namaKategori).join(', ')}. Dijual per ${barang.satuan}.${
          merek.length ? ` Merek yang dikenali Sowara: ${merek.slice(0, 5).join(', ')}${merek.length > 5 ? ' dan lainnya' : ''}.` : ''
        }`
      : null)
  )
}

const URUTAN = '.ss, .dt-judul, .dt-deskripsi, .dt-tag, .dh-total, .rw, .dt-aksi, .dt-panel, .dt-merek'

function KerangkaDetail() {
  return (
    <div className="dt dt-lihat" aria-busy="true" aria-label="Memuat detail barang" role="status">
      <header className="dt-kepala kerangka-kepala">
        <span className="kerangka dt-kerangka-foto" aria-hidden="true" />
      </header>
      <div className="dt-kiri" aria-hidden="true">
        <span className="kerangka dt-kerangka-judul" />
        <span className="kerangka dt-kerangka-baris" />
        <span className="kerangka dt-kerangka-baris" />
        <span className="kerangka dt-kerangka-tag" />
        <div className="dh-total">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="kerangka dt-kerangka-stat" />
          ))}
        </div>
        <span className="kerangka rw-kerangka" />
        <span className="kerangka dt-kerangka-tombol" />
      </div>
      <section className="dt-panel" aria-hidden="true">
        <span className="kerangka dt-kerangka-baris" />
        <ul className="dt-daftar">
          <li className="kerangka dt-kerangka-merek" />
          <li className="kerangka dt-kerangka-merek" />
        </ul>
      </section>
    </div>
  )
}

function Total({ ikon, judul, nilai }) {
  return (
    <div className="dh-total-item">
      <span className="dh-total-ikon" aria-hidden="true">
        {ikon}
      </span>
      <dt>{judul}</dt>
      <dd className="angka">{nilai}</dd>
    </div>
  )
}

export default function DetailBarang({ id }) {
  const { muat, daftar, warung } = useDaftarBarang()
  const { prediksi } = usePrediksi()
  const online = useOnline()
  const [rentang, setRentang] = useState('minggu')
  const [ubah, setUbah] = useState(false)
  const [gulirSelesai, setGulirSelesai] = useState(false)
  const akar = useRef(null)
  const { sembunyi } = useMerekSembunyi(id)
  const riwayat = useMuat((sinyal) => api.riwayatBarang(id, rentang, sinyal), rentang)
  const barang = daftar.find((b) => b.id === id) ?? null
  const tutup = () => pindah('/barang')
  const tampilSiap = muat.siap && !muat.galat && Boolean(barang)
  const adaData = riwayat.siap && Boolean(riwayat.data)
  useStagger(akar, URUTAN, 'layar', tampilSiap)
  useEffect(() => {
    if (!adaData) return undefined
    const jeda = setTimeout(() => setGulirSelesai(true), DURASI_GULIR + 100)
    return () => clearTimeout(jeda)
  }, [adaData])

  if (!muat.siap) return <KerangkaDetail />
  if (muat.galat) {
    return (
      <div className="dh">
        <GalatForm pesan={`${muat.galat} Cek koneksi internet, lalu tekan Coba lagi untuk memuat detail barang.`} onUlang={() => muat.ulang()} />
      </div>
    )
  }
  if (!barang) {
    return (
      <div className="dh">
        <GalatForm pesan="Barang ini tidak ada di daftar. Kembali ke Daftar Barang lalu pilih barang lain." />
        <Tombol varian="primer" onClick={tutup}>
          Kembali ke Daftar Barang
        </Tombol>
      </div>
    )
  }

  const baris = prediksi.baris.find((b) => b.id === barang.id) ?? null
  const deskripsi = deskripsiBarang(barang)
  const kategori = barang.katalog?.kategori ?? barang.kategori
  const data = riwayat.siap ? riwayat.data : null

  const panjang = barang.nama.length
  const skala = panjang <= 10 ? 1 : panjang <= 14 ? 0.72 : 0.58

  return (
    <div className="dt dt-lihat" ref={akar}>
      <Goresan bentuk="detail" kelas="dt-coretan dt-coretan-a" tunda="0s" />
      <Goresan bentuk="detail" kelas="dt-coretan dt-coretan-b" tunda="0.5s" />
      <header className="dt-kepala">
        <FotoKepala item={barang} />
        <div className="dt-kembali">
          <BackButton varian="detail" onKlik={tutup} />
        </div>
        <StatusStok barang={barang} prediksi={baris} />
      </header>
      <div className="dt-kiri">
        <h1 className="dt-judul" style={{ '--skala': skala }}>
          {barang.nama.toUpperCase()}
        </h1>
        {deskripsi ? <p className="dt-deskripsi">{deskripsi}</p> : null}
        <div className="dt-tag">
          <p>Tag:</p>
          {kategori.length ? (
            <ul>
              {kategori.map((slug) => (
                <li key={slug}>{namaKategori(slug)}</li>
              ))}
            </ul>
          ) : (
            <p>Kategori belum diketahui.</p>
          )}
        </div>
        <dl className="dh-total">
          <Total ikon={<img className="dh-ikon dh-ikon-kotak" src="/assets/detail-barang/ikon-keluar.svg" alt="" />} judul="Jumlah Barang Keluar:" nilai={data ? <Bergulir nilai={data.jumlah.terjual} kunci={`dt-${barang.id}-keluar`} diam={gulirSelesai} format={(n) => `${formatAngka(n)} ${barang.satuan}`} /> : '-'} />
          <Total ikon={<img className="dh-ikon dh-ikon-kotak" src="/assets/detail-barang/ikon-masuk.svg" alt="" />} judul="Jumlah Barang Masuk:" nilai={data ? <Bergulir nilai={data.jumlah.masuk} kunci={`dt-${barang.id}-masuk`} diam={gulirSelesai} format={(n) => `${formatAngka(n)} ${barang.satuan}`} /> : '-'} />
          <Total ikon={<img className="dh-ikon dh-ikon-uang" src="/assets/detail-barang/ikon-pembelian.svg" alt="" />} judul="Total Pembelian Barang" nilai={data ? formatRupiah(data.pembelian) : '-'} />
          <Total ikon={<img className="dh-ikon dh-ikon-uang" src="/assets/detail-barang/ikon-penjualan.svg" alt="" />} judul="Total Penjualan Barang" nilai={data ? <Bergulir nilai={data.penjualan} kunci={`dt-${barang.id}-jual`} diam={gulirSelesai} format={formatRupiah} /> : '-'} />
        </dl>
        <GrafikRiwayat rentang={rentang} onRentang={setRentang} muat={riwayat} />
        <div className="dt-aksi">
          <button type="button" className="dt-tombol" onClick={tutup}>
            Tutup Detail Barang
          </button>
        </div>
      </div>
      <DaftarMerek
        key={barang.id}
        barang={barang}
        sembunyi={sembunyi}
        online={online}
        onUbahHarga={() => setUbah(true)}
        onSimpan={async ({ perubahan, hapus }) => {
          if (perubahan.length) await api.aturStokMerek(barang.id, perubahan)
          hapus.forEach((m) => sembunyikanMerek(warung, barang.id, m))
          muat.ulang(true)
        }}
      />
      {ubah ? (
        <DialogUbahHarga
          barang={barang}
          onTutup={() => setUbah(false)}
          onSimpan={async (hasil) => {
            await api.ubahBarang(barang.id, hasil)
            muat.ulang(true)
            tampilkan({ judul: `Harga ${barang.label} sudah diperbarui.`, durasi: 4000 })
            setUbah(false)
          }}
        />
      ) : null}
    </div>
  )
}
