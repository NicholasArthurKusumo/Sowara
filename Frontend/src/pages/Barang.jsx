import { useMemo, useRef, useState } from 'react'
import { GalatForm, PesanKosong } from '../components/ui/Status.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import BannerStok from '../components/barang/BannerStok.jsx'
import PencarianBarang from '../components/barang/PencarianBarang.jsx'
import { pilihBanner } from '../lib/banner.js'
import { pindah } from '../lib/router.jsx'
import { saringBarang } from '../lib/saringBarang.js'
import { PESAN_KOSONG_DAFTAR, PESAN_TAK_DITEMUKAN } from '../lib/status.js'
import { useDaftarBarang, usePrediksi } from '../lib/useDaftarBarang.js'
import { useStagger } from '../lib/useStatus.js'

const URUTAN = ':scope > :not(dialog):not([aria-hidden])'
const PESAN_KATEGORI_KOSONG = 'Belum ada barang di kategori ini. Pilih kategori lain atau tambah barang.'

export default function Barang() {
  const { muat, daftar } = useDaftarBarang()
  const { siap: prediksiSiap, prediksi } = usePrediksi()
  const [kueri, setKueri] = useState('')
  const [kategori, setKategori] = useState(null)
  const akar = useRef(null)
  const memuat = !muat.siap
  useStagger(akar, URUTAN, 'layar', memuat)

  const tampil = useMemo(() => saringBarang(daftar, { kueri, kategori }), [daftar, kueri, kategori])
  const banner = muat.siap && prediksiSiap ? pilihBanner({ prediksi, daftar }) : null
  const tambah = () => pindah('/barang/tambah')

  return (
    <div className="bf" ref={akar}>
      <h1 className="bf-judul">DAFTAR BARANG</h1>
      <div className="bf-badan">
        <section className="bf-panel" aria-label="Daftar barang">
          <PencarianBarang kueri={kueri} onKueri={setKueri} kategori={kategori} onKategori={setKategori} />
          {memuat ? (
            <ul className="bf-grid" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <li key={i} className="kb-kerangka" />
              ))}
            </ul>
          ) : muat.galat ? (
            <GalatForm pesan={`${muat.galat} Tekan Coba lagi untuk memuat daftar barang.`} onUlang={() => muat.ulang()} />
          ) : daftar.length === 0 ? (
            <PesanKosong kelas="bf-kosong" pesan={PESAN_KOSONG_DAFTAR} label="Tambah barang" onKlik={tambah} />
          ) : tampil.length === 0 ? (
            <PesanKosong kelas="bf-kosong" pesan={kueri.trim() ? PESAN_TAK_DITEMUKAN : PESAN_KATEGORI_KOSONG} />
          ) : (
            <ul className="bf-grid" aria-label="Daftar barang">
              {tampil.map((b) => (
                <li key={b.id}>
                  <KartuBarang
                    barang={b}
                    onPilih={(id) => pindah(`/barang/${id}`)}
                    saatTahan={(id) => pindah(`/barang/pilih?dipilih=${id}`)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="bf-samping">
          <button type="button" className="bf-pil" onClick={tambah}>
            Tambah Barang
          </button>
          <button type="button" className="bf-pil" onClick={() => pindah('/barang/pilih')}>
            Pilih Barang
          </button>
          <BannerStok banner={banner} />
        </aside>
      </div>
    </div>
  )
}
