import { useMemo, useRef, useState } from 'react'
import BackButton from '../components/ui/BackButton.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import Tombol from '../components/ui/Tombol.jsx'
import { GalatForm, PesanKosong } from '../components/ui/Status.jsx'
import KartuBarang from '../components/KartuBarang.jsx'
import PencarianBarang from '../components/barang/PencarianBarang.jsx'
import { sembunyikan } from '../lib/barangSembunyi.js'
import { alihPilihan, pilihSemua } from '../lib/pilihSemua.js'
import { pindah } from '../lib/router.jsx'
import { saringBarang } from '../lib/saringBarang.js'
import { PESAN_KOSONG_DAFTAR, PESAN_TAK_DITEMUKAN } from '../lib/status.js'
import { useDaftarBarang } from '../lib/useDaftarBarang.js'
import { umumkan, useStagger } from '../lib/useStatus.js'

const URUTAN = ':scope > :not(dialog):not([aria-hidden])'
const PESAN_KATEGORI_KOSONG = 'Belum ada barang di kategori ini. Pilih kategori lain atau tambah barang.'

function awalPilihan() {
  const id = Number(new URLSearchParams(window.location.search).get('dipilih'))
  return Number.isInteger(id) && id > 0 ? [id] : []
}

export default function PilihBarang() {
  const { muat, daftar, warung } = useDaftarBarang()
  const [kueri, setKueri] = useState('')
  const [kategori, setKategori] = useState(null)
  const [terpilih, setTerpilih] = useState(awalPilihan)
  const [konfirmasi, setKonfirmasi] = useState(false)
  const akar = useRef(null)
  const memuat = !muat.siap
  useStagger(akar, URUTAN, 'layar', memuat)

  const tampil = useMemo(() => saringBarang(daftar, { kueri, kategori }), [daftar, kueri, kategori])
  const ada = useMemo(() => new Set(daftar.map((b) => b.id)), [daftar])
  const aktif = terpilih.filter((id) => ada.has(id))
  const batal = () => pindah('/barang')

  function hapus() {
    sembunyikan(warung, aktif)
    umumkan(`${aktif.length} barang dihapus dari daftar`)
    setKonfirmasi(false)
    setTerpilih([])
    pindah('/barang')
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
          {memuat ? (
            <ul className="bf-grid" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <li key={i} className="kb-kerangka" />
              ))}
            </ul>
          ) : muat.galat ? (
            <GalatForm pesan={`${muat.galat} Tekan Coba lagi untuk memuat daftar barang.`} onUlang={() => muat.ulang()} />
          ) : daftar.length === 0 ? (
            <PesanKosong kelas="bf-kosong" pesan={PESAN_KOSONG_DAFTAR} label="Tambah barang" onKlik={() => pindah('/barang/tambah')} />
          ) : tampil.length === 0 ? (
            <PesanKosong kelas="bf-kosong" pesan={kueri.trim() ? PESAN_TAK_DITEMUKAN : PESAN_KATEGORI_KOSONG} />
          ) : (
            <ul className="bf-grid" aria-label="Pilih barang">
              {tampil.map((b) => (
                <li key={b.id}>
                  <KartuBarang
                    barang={b}
                    varian="pilih"
                    terpilih={aktif.includes(b.id)}
                    onPilih={(id) => setTerpilih((t) => alihPilihan(t, id))}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="bf-samping">
          <button type="button" className="bf-pil" onClick={() => setKonfirmasi(true)} disabled={aktif.length === 0}>
            Hapus Barang{aktif.length ? ` (${aktif.length})` : ''}
          </button>
          <button type="button" className="bf-pil" onClick={() => setTerpilih(pilihSemua(daftar, { kueri, kategori }))} disabled={tampil.length === 0}>
            Pilih Semua Barang
          </button>
          <button type="button" className="bf-pil" onClick={batal}>
            Batal
          </button>
        </aside>
      </div>
      {konfirmasi ? (
        <Dialog
          terbuka
          onTutup={() => setKonfirmasi(false)}
          judul={`Hapus ${aktif.length} barang dari daftar?`}
          kaki={
            <div className="kelompok-tombol">
              <Tombol varian="teks" onClick={() => setKonfirmasi(false)}>
                Batal
              </Tombol>
              <Tombol varian="primer" data-fokus onClick={hapus}>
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
