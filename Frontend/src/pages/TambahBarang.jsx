import { useMemo, useRef, useState } from 'react'
import Ikon from '../components/ui/Ikon.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { GalatForm, PesanKosong } from '../components/ui/Status.jsx'
import { AlasanKunci } from '../components/akun/Auth.jsx'
import FilterKategori from '../components/FilterKategori.jsx'
import DetailTambah from '../components/akun/DetailTambah.jsx'
import Goresan from '../components/akun/Goresan.jsx'
import { FotoBarang } from '../components/barang/Foto.jsx'
import { IkonKeranjang, IkonKotak } from '../components/barang/IkonTerdaftar.jsx'
import * as api from '../lib/apiSowara.js'
import { badanBarang, daftarkanBarang } from '../lib/barangBaru.js'
import { namaSudahAda } from '../lib/barangApi.js'
import { sembunyikan, tampilkanLagi } from '../lib/barangSembunyi.js'
import { fotoBarang } from '../lib/fotoBarang.js'
import { pindah } from '../lib/router.jsx'
import { PESAN_KOSONG_DAFTAR, PESAN_TAK_DITEMUKAN } from '../lib/status.js'
import { alasanSelesaiTambah, alasanTambahKatalog, galatTindakan, pesanDihapus } from '../lib/keadaanBarang.js'
import { useDaftarBarang } from '../lib/useDaftarBarang.js'
import { umumkan, useOnline, useStagger } from '../lib/useStatus.js'
import { labelKategori, saringKatalog } from '../services/daftarBarang.js'
import { cariKatalog } from '../services/katalog.js'

const URUTAN = '.ob-kepala, .ob-cari, .ob-grid > li:nth-child(-n+6), .ob-panel'

export default function TambahBarang() {
  const { muat, daftar, warung } = useDaftarBarang()
  const online = useOnline()
  const [kueri, setKueri] = useState('')
  const [kategori, setKategori] = useState(null)
  const [baru, setBaru] = useState(null)
  const [sesi, setSesi] = useState([])
  const akar = useRef(null)
  useStagger(akar, URUTAN)
  const tampil = useMemo(() => saringKatalog(kueri, kategori), [kueri, kategori])
  const ada = useMemo(() => new Set(daftar.map((b) => b.id)), [daftar])
  const dalamPanel = sesi.filter((s) => ada.has(s.id))
  const alasanTambah = alasanTambahKatalog({ siap: muat.siap, online })
  const alasanSelesai = alasanSelesaiTambah(dalamPanel.length)

  if (baru) {
    const katalog = cariKatalog(baru)
    return (
      <DetailTambah
        key={katalog.produkId}
        katalog={{ ...katalog, foto: fotoBarang(katalog.nama)?.header ?? katalog.foto }}
        awalIsian={[]}
        halangan={online ? null : 'Butuh internet untuk menambah barang.'}
        onKirim={async (isian) => {
          const barang = await daftarkanBarang(badanBarang(katalog, isian), api).catch((e) => {
            throw new Error(galatTindakan(e, 'Menambah barang', online))
          })
          tampilkanLagi(warung, [barang.id])
          setSesi((s) => [...s.filter((x) => x.id !== barang.id), { id: barang.id, produkId: katalog.produkId }])
          muat.ulang(true)
          umumkan(`${katalog.nama} ditambahkan`)
          setBaru(null)
        }}
        onSelesai={() => {}}
        onBatal={() => setBaru(null)}
      />
    )
  }

  return (
    <main className="ob" ref={akar}>
      <Goresan bentuk="kananAtas" sekali kunci="barang-kanan" />
      <Goresan bentuk="kiriBawah" sekali kunci="barang-kiri" tunda="0.25s" />
      <header className="ob-kepala">
        <BackButton onKlik={() => pindah('/barang')} />
        <h1 className="au-judul">TAMBAH BARANG BARU</h1>
      </header>
      <div className="ob-cari">
        <label htmlFor="ob-cari" className="sr-only">
          Cari barang
        </label>
        <input id="ob-cari" type="search" className="ob-cari-isi" placeholder="Ketikkan item yang ingin dicari" value={kueri} onChange={(e) => setKueri(e.target.value)} />
      </div>
      <FilterKategori nilai={kategori} onUbah={setKategori} />
      <AlasanKunci id="alasan-tambah" teks={alasanTambah} />
      <ul className="ob-grid">
        {tampil.length === 0 ? <PesanKosong as="li" kelas="ob-kosong" pesan={PESAN_TAK_DITEMUKAN} /> : null}
        {tampil.map((k) => {
          const terdaftar = namaSudahAda(daftar, k.nama)
          return (
            <li key={k.produkId} className="ob-kartu" data-terdaftar={terdaftar ? '' : undefined}>
              <p className="ob-label">{labelKategori(k.kategori[0])}</p>
              <div className="ob-kartu-dalam">
                <div className="ob-foto-bungkus">
                  <FotoBarang item={k} kelas="ob-foto" />
                  <div className="ob-lapis" aria-hidden="true">
                    <span className="ob-ikon">
                      <IkonKeranjang />
                      <IkonKotak />
                    </span>
                    <span className="ob-lapis-teks">Barang Sudah Terdaftar</span>
                  </div>
                </div>
                <p className="ob-nama">{k.nama}</p>
                <button
                  type="button"
                  className="ob-tombol"
                  disabled={terdaftar}
                  aria-disabled={terdaftar || alasanTambah ? 'true' : undefined}
                  aria-describedby={!terdaftar && alasanTambah ? 'alasan-tambah' : undefined}
                  aria-label={terdaftar ? `${k.nama}, sudah terdaftar` : `${k.nama}: Tambah ke Daftar Barang`}
                  onClick={() => (alasanTambah ? null : setBaru(k.produkId))}
                >
                  <span className="ob-tb-aktif">Tambah ke Daftar Barang</span>
                  <span className="ob-tb-mati" aria-hidden="true">
                    <span className="ob-centang">
                      <Ikon nama="centang" ukuran={18} />
                    </span>
                    Sudah Terdaftar
                  </span>
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <section className="ob-panel" aria-labelledby="ob-judul-panel">
        <div className="ob-panel-kepala">
          <img src="/assets/akun/keranjang-panel.svg" alt="" width="37" height="33" />
          <h2 id="ob-judul-panel">Daftar Item yang sudah terdaftar</h2>
        </div>
        <ul className="ob-terdaftar">
          {!muat.siap ? (
            <li aria-busy="true" aria-label="Memuat daftar barang">
              <span className="kerangka ob-kerangka-baris" aria-hidden="true" />
              <span className="kerangka ob-kerangka-baris" aria-hidden="true" />
            </li>
          ) : muat.galat ? (
            <li>
              <GalatForm pesan={`${muat.galat} Cek koneksi internet, lalu tekan Coba lagi untuk memuat daftar barang.`} onUlang={() => muat.ulang()} />
            </li>
          ) : dalamPanel.length === 0 ? (
            <PesanKosong as="li" kelas="ob-kosong ob-kosong-panel" pesan={`${PESAN_KOSONG_DAFTAR} Tekan Tambah ke Daftar Barang pada kartu di kiri.`} />
          ) : null}
          {dalamPanel.map((s) => {
            const k = cariKatalog(s.produkId)
            return (
              <li key={s.id} className="ob-item">
                <div className="ob-item-dalam">
                  <FotoBarang item={k} kelas="ob-item-foto" />
                  <div className="ob-item-teks">
                    <p className="ob-label">{labelKategori(k.kategori[0])}</p>
                    <p className="ob-nama">{k.nama}</p>
                    <button
                      type="button"
                      className="ob-batal"
                      aria-label={`Batalkan ${k.nama}`}
                      onClick={() => {
                        sembunyikan(warung, [s.id])
                        umumkan(pesanDihapus([k.nama]))
                      }}
                    >
                      Batalkan
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <AlasanKunci id="alasan-selesai" teks={alasanSelesai} />
        <button
          type="button"
          className="ob-selesai"
          aria-disabled={alasanSelesai ? 'true' : undefined}
          aria-describedby={alasanSelesai ? 'alasan-selesai' : undefined}
          onClick={() => (alasanSelesai ? null : pindah('/barang'))}
        >
          Selesaikan Pendaftaran
        </button>
      </section>
    </main>
  )
}
