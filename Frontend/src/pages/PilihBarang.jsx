import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import BackButton from '../components/ui/BackButton.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { AlasanKunci } from '../components/akun/Auth.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import KeadaanGrid from '../components/barang/KeadaanGrid.jsx'
import PencarianBarang from '../components/barang/PencarianBarang.jsx'
import { sembunyikan } from '../lib/barangSembunyi.js'
import { alihPilihan, pilihSemua } from '../lib/pilihSemua.js'
import { pindah } from '../lib/router.jsx'
import { bolehGerak } from '../lib/gerak.js'
import { jadwalHapus, selisihPosisi } from '../lib/animasiBarang.js'
import { saringBarang } from '../lib/saringBarang.js'
import { alasanHapusBarang, alasanPilihSemua, keadaanGrid, pesanDihapus } from '../lib/keadaanBarang.js'
import { useDaftarBarang } from '../lib/useDaftarBarang.js'
import { umumkan, useStagger } from '../lib/useStatus.js'

const URUTAN = '.bf-judul, .bf-cari, .bf-grid > li:nth-child(-n+8), .kosong-keadaan'

function awalPilihan() {
  const id = Number(new URLSearchParams(window.location.search).get('dipilih'))
  return Number.isInteger(id) && id > 0 ? [id] : []
}

function catatPosisi(akar, kecuali = []) {
  const hasil = {}
  akar?.querySelectorAll('.bf-grid > li[data-id]').forEach((li) => {
    const id = li.getAttribute('data-id')
    if (kecuali.includes(Number(id))) return
    const r = li.getBoundingClientRect()
    hasil[id] = { x: r.left, y: r.top }
  })
  return hasil
}

export default function PilihBarang() {
  const { muat, daftar, warung } = useDaftarBarang()
  const [kueri, setKueri] = useState('')
  const [kategori, setKategori] = useState(null)
  const [terpilih, setTerpilih] = useState(awalPilihan)
  const [konfirmasi, setKonfirmasi] = useState(false)
  const [keluar, setKeluar] = useState([])
  const posisi = useRef(null)
  const hidup = useRef(true)
  const akar = useRef(null)

  const tampil = useMemo(() => saringBarang(daftar, { kueri, kategori }), [daftar, kueri, kategori])
  const ada = useMemo(() => new Set(daftar.map((b) => b.id)), [daftar])
  const aktif = terpilih.filter((id) => ada.has(id))
  const batal = () => pindah('/barang')
  const keadaan = keadaanGrid({ siap: muat.siap, galat: muat.galat, jumlahDaftar: daftar.length, jumlahTampil: tampil.length, kueri, kategori })
  useStagger(akar, URUTAN, 'layar', `${muat.siap}-${keadaan}`)
  const alasanHapus = alasanHapusBarang(aktif.length)
  const alasanSemua = alasanPilihSemua(tampil.length)

  useEffect(() => {
    hidup.current = true
    return () => {
      hidup.current = false
    }
  }, [])

  useLayoutEffect(() => {
    const awal = posisi.current
    if (!awal || !akar.current) return
    posisi.current = null
    const akhir = catatPosisi(akar.current)
    selisihPosisi(awal, akhir).forEach(({ id, dx, dy }) => {
      akar.current
        .querySelector(`.bf-grid > li[data-id="${id}"]`)
        ?.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: jadwalHapus(true).tata, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' })
    })
  }, [tampil])

  function hapus() {
    const ids = aktif
    umumkan(pesanDihapus(daftar.filter((b) => ids.includes(b.id)).map((b) => b.nama)))
    setKonfirmasi(false)
    const jadwal = jadwalHapus(bolehGerak())
    const selesai = () => {
      sembunyikan(warung, ids)
      setTerpilih([])
      setKeluar([])
    }
    if (!jadwal.animasi) {
      selesai()
      pindah('/barang')
      return
    }
    setKeluar(ids)
    setTimeout(() => {
      posisi.current = catatPosisi(akar.current, ids)
      selesai()
      setTimeout(() => {
        if (hidup.current) pindah('/barang')
      }, jadwal.tata)
    }, jadwal.keluar)
  }

  return (
    <div className="bf" ref={akar}>
      <div className="bf-kepala">
        <BackButton varian="biasa" onKlik={batal} />
        <h1 className="bf-judul">PILIH BARANG</h1>
      </div>
      <div className="bf-badan">
        <section className="bf-panel" aria-label="Pilih barang">
          <PencarianBarang kueri={kueri} onKueri={setKueri} kategori={kategori} onKategori={setKategori} />
          <KeadaanGrid
            keadaan={keadaan}
            galat={muat.galat}
            onUlang={() => muat.ulang()}
            onTambah={() => pindah('/barang/tambah')}
            onBersih={() => setKueri('')}
            onSemuaKategori={() => setKategori(null)}
          >
            <ul className="bf-grid" aria-label="Pilih barang">
              {tampil.map((b) => (
                <li key={b.id} data-id={b.id} data-keluar={keluar.includes(b.id) ? '' : undefined}>
                  <KartuBarang
                    barang={b}
                    varian="pilih"
                    terpilih={aktif.includes(b.id)}
                    onPilih={(id) => setTerpilih((t) => alihPilihan(t, id))}
                  />
                </li>
              ))}
            </ul>
          </KeadaanGrid>
        </section>
        <aside className="bf-samping bf-geser">
          <AlasanKunci id="alasan-hapus" teks={alasanHapus} />
          <button
            type="button"
            className="bf-pil bf-pil-hapus"
            style={{ '--i': 0 }}
            aria-disabled={alasanHapus ? 'true' : undefined}
            aria-describedby={alasanHapus ? 'alasan-hapus' : undefined}
            onClick={() => (alasanHapus ? null : setKonfirmasi(true))}
          >
            Hapus Barang{aktif.length ? ` (${aktif.length})` : ''}
          </button>
          <AlasanKunci id="alasan-semua" teks={alasanSemua} />
          <button
            type="button"
            className="bf-pil"
            style={{ '--i': 1 }}
            aria-disabled={alasanSemua ? 'true' : undefined}
            aria-describedby={alasanSemua ? 'alasan-semua' : undefined}
            onClick={() => (alasanSemua ? null : setTerpilih(pilihSemua(daftar, { kueri, kategori })))}
          >
            Pilih Semua Barang
          </button>
          <button type="button" className="bf-pil" style={{ '--i': 2 }} onClick={batal}>
            Batal
          </button>
        </aside>
      </div>
      {konfirmasi ? (
        <Dialog
          kelas="dialog-hapus"
          terbuka
          onTutup={() => setKonfirmasi(false)}
          judul={`Hapus ${aktif.length} barang dari daftar?`}
          kaki={
            <div className="kelompok-tombol">
              <Tombol varian="teks" onClick={() => setKonfirmasi(false)}>
                Batal
              </Tombol>
              <Tombol varian="primer" className="hapus-pink" data-fokus onClick={hapus}>
                Hapus
              </Tombol>
            </div>
          }
        >
          <p>Barang hanya disembunyikan dari daftar di perangkat ini. Semua transaksi dan riwayat stoknya tetap tersimpan.</p>
        </Dialog>
      ) : null}
    </div>
  )
}
