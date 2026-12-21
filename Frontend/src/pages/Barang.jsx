import { useMemo, useRef, useState } from 'react'
import KartuBarang from '../components/KartuBarang.jsx'
import KeadaanGrid from '../components/barang/KeadaanGrid.jsx'
import BannerStok from '../components/barang/BannerStok.jsx'
import PencarianBarang from '../components/barang/PencarianBarang.jsx'
import { pilihBanner } from '../lib/banner.js'
import { pindah } from '../lib/router.jsx'
import { saringBarang } from '../lib/saringBarang.js'
import { keadaanGrid } from '../lib/keadaanBarang.js'
import { useDaftarBarang, usePrediksi } from '../lib/useDaftarBarang.js'
import { useStagger } from '../lib/useStatus.js'

const URUTAN = '.bf-judul, .bf-pil, .bn, .bf-cari, .bf-grid > li:nth-child(-n+8), .kosong-keadaan'

export default function Barang() {
  const { muat, daftar } = useDaftarBarang()
  const { siap: prediksiSiap, prediksi, galat: galatPrediksi, ulang: ulangPrediksi } = usePrediksi()
  const [kueri, setKueri] = useState('')
  const [kategori, setKategori] = useState(null)
  const akar = useRef(null)

  const tampil = useMemo(() => saringBarang(daftar, { kueri, kategori }), [daftar, kueri, kategori])
  const banner = muat.siap && prediksiSiap && !galatPrediksi ? pilihBanner({ prediksi, daftar }) : null
  const keadaan = keadaanGrid({ siap: muat.siap, galat: muat.galat, jumlahDaftar: daftar.length, jumlahTampil: tampil.length, kueri, kategori })
  const tambah = () => pindah('/barang/tambah')
  useStagger(akar, URUTAN, 'layar', `${muat.siap}-${prediksiSiap}-${keadaan}`)

  return (
    <div className="bf" ref={akar}>
      <h1 className="bf-judul">DAFTAR BARANG</h1>
      <div className="bf-badan">
        <section className="bf-panel" aria-label="Daftar barang">
          <PencarianBarang kueri={kueri} onKueri={setKueri} kategori={kategori} onKategori={setKategori} />
          <KeadaanGrid
            keadaan={keadaan}
            galat={muat.galat}
            onUlang={() => muat.ulang()}
            onTambah={tambah}
            onBersih={() => setKueri('')}
            onSemuaKategori={() => setKategori(null)}
          >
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
          </KeadaanGrid>
        </section>
        <aside className="bf-samping">
          <button type="button" className="bf-pil" onClick={tambah}>
            Tambah Barang
          </button>
          <button type="button" className="bf-pil" onClick={() => pindah('/barang/pilih')}>
            Pilih Barang
          </button>
          <BannerStok banner={banner} galat={muat.siap && prediksiSiap ? galatPrediksi : undefined} onUlang={ulangPrediksi} />
        </aside>
      </div>
    </div>
  )
}
