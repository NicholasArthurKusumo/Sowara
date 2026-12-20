import { useCallback, useEffect, useRef, useState } from 'react'
import DetailTambah from '../akun/DetailTambah.jsx'
import * as api from '../../lib/apiSowara.js'
import { badanBarang, belumTerdaftar, daftarkanBarang } from '../../lib/barangBaru.js'
import { fotoBarang } from '../../lib/fotoBarang.js'
import { infoKatalog } from '../../lib/infoKatalog.js'
import { PESAN_OFFLINE, PESAN_SUKSES_BARANG, PESAN_TAK_DITEMUKAN } from '../../lib/status.js'
import { umumkan, useOnline, useStagger } from '../../lib/useStatus.js'
import { labelKategori, saringKatalog, simpanIsianBarang } from '../../services/daftarBarang.js'

const AWAL = { siap: false, galat: '', daftar: [] }

function Kartu({ nama, kategori, foto, tombol, terpilih, onKlik }) {
  return (
    <li className="pl-kartu" data-terpilih={terpilih || undefined}>
      <p>{kategori}</p>
      {foto ? <img src={foto} alt="" loading="lazy" /> : <span aria-hidden="true">{nama.slice(0, 1).toUpperCase()}</span>}
      <h3>{nama}</h3>
      <button type="button" aria-pressed={terpilih} aria-label={`${tombol}: ${nama}`} onClick={onKlik}>
        {tombol}
      </button>
    </li>
  )
}

function Kerangka() {
  return (
    <ul className="pl-grid" aria-busy="true" aria-label="Memuat barang">
      {[1, 2, 3, 4, 5].map((n) => (
        <li key={n} className="pl-kerangka" />
      ))}
    </ul>
  )
}

function Isi({ item, onTutup, onPilih, tahap, setTahap }) {
  const online = useOnline()
  const [data, setData] = useState(AWAL)
  const [dipilih, setDipilih] = useState(item.barangId ?? null)
  const [cari, setCari] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')

  const akar = useRef(null)
  useStagger(akar, '.pl-grid > .pl-kartu', 'layar', `${data.siap}-${tahap.nama}-${Boolean(tahap.katalog)}`)

  const muat = useCallback(async () => {
    setData(AWAL)
    try {
      setData({ siap: true, galat: '', daftar: await api.daftarBarang() })
    } catch (e) {
      setData({ siap: true, galat: e.message, daftar: [] })
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  const barang = data.daftar.find((b) => b.id === dipilih)
  const tersimpan = Boolean(item.id)
  let alasan = null
  if (sibuk) alasan = 'Menyimpan pilihan ...'
  else if (!online && tersimpan) alasan = 'Butuh internet untuk menyimpan pilihan.'
  else if (!barang) alasan = 'Pilih satu barang dulu.'

  async function benar() {
    if (alasan) return
    setSibuk(true)
    setGalat('')
    try {
      await onPilih(barang)
    } catch (e) {
      setGalat(e.message)
      setSibuk(false)
    }
  }

  if (tahap.katalog) {
    const katalog = tahap.katalog
    return (
      <DetailTambah
        key={katalog.produkId}
        katalog={{ ...katalog, foto: fotoBarang(katalog.nama)?.header ?? katalog.foto }}
        halangan={online ? null : 'Butuh internet untuk menambah barang.'}
        onKirim={async (isian) => {
          const baru = await daftarkanBarang(badanBarang(katalog, isian), api)
          simpanIsianBarang(katalog.produkId, isian)
          umumkan(PESAN_SUKSES_BARANG)
          await onPilih(baru)
        }}
        onSelesai={() => {}}
        onBatal={() => setTahap({ nama: 'katalog' })}
      />
    )
  }

  const keKatalog = tahap.nama === 'katalog'
  const belum = keKatalog ? belumTerdaftar(saringKatalog(cari), data.daftar) : []

  return (
    <div className="pl" ref={akar}>
      <h2 id="pl-judul">{keKatalog ? 'Tambah Barang Baru' : 'Pilih Barang yang kamu bicarakan'}</h2>
      {online ? null : (
        <p className="pl-offline" role="status">
          {PESAN_OFFLINE}
        </p>
      )}
      {keKatalog ? (
        <input
          type="search"
          className="pl-cari"
          aria-label="Cari barang"
          placeholder="Ketikkan item yang ingin dicari"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      ) : null}
      {!data.siap ? (
        <Kerangka />
      ) : data.galat ? (
        <div className="pl-keadaan" role="alert">
          <p>{data.galat}</p>
          <button type="button" className="pl-tombol" onClick={muat}>
            Coba lagi
          </button>
        </div>
      ) : (keKatalog ? belum : data.daftar).length === 0 ? (
        <p className="pl-keadaan">
          {keKatalog
            ? cari
              ? PESAN_TAK_DITEMUKAN
              : 'Semua barang katalog sudah terdaftar.'
            : 'Belum ada barang terdaftar. Tekan "Masih belum ada".'}
        </p>
      ) : (
        <ul className="pl-grid">
          {keKatalog
            ? belum.map((k) => (
                <Kartu
                  key={k.produkId}
                  nama={k.nama}
                  kategori={labelKategori(k.kategori[0])}
                  foto={fotoBarang(k.nama)?.thumb}
                  tombol="Tambah Barang"
                  onKlik={() => setTahap({ katalog: k })}
                />
              ))
            : data.daftar.map((b) => (
                <Kartu
                  key={b.id}
                  nama={b.nama}
                  kategori={infoKatalog(b.nama).kategori[0] ?? `Satuan: ${b.satuan}`}
                  foto={fotoBarang(b.nama)?.thumb}
                  tombol={dipilih === b.id ? 'Dipilih' : 'Pilih Barang'}
                  terpilih={dipilih === b.id}
                  onKlik={() => setDipilih(b.id)}
                />
              ))}
        </ul>
      )}
      {galat ? (
        <p className="br-galat" role="alert">
          {galat}
        </p>
      ) : null}
      <div className="pl-aksi">
        {keKatalog ? (
          <button type="button" className="pl-tombol pl-tombol-pink" onClick={() => setTahap({ nama: 'pilih' })}>
            Batalkan Penambahan
          </button>
        ) : (
          <>
            <div className="pl-benar">
              <button
                type="button"
                className="pl-tombol"
                aria-disabled={alasan ? 'true' : undefined}
                aria-describedby={alasan ? 'pl-alasan' : undefined}
                onClick={benar}
              >
                <img src="/assets/barang/ikon/benar.svg" alt="" />
                Ya Sudah Benar
              </button>
              {alasan ? <p id="pl-alasan">{alasan}</p> : null}
            </div>
            <button type="button" className="pl-tombol pl-tombol-pink" onClick={() => setTahap({ nama: 'katalog' })}>
              <img src="/assets/barang/ikon/belum.svg" alt="" />
              Masih belum ada
            </button>
            <button type="button" className="pl-tutup" aria-label="Tutup" onClick={onTutup}>
              Batal
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default function GantiItem({ item, onTutup, onPilih }) {
  const ref = useRef(null)
  const asal = useRef(null)
  const [tahap, setTahap] = useState({ nama: 'pilih' })
  const buka = Boolean(item)

  useEffect(() => {
    const dialog = ref.current
    if (buka && !dialog.open) {
      asal.current = document.activeElement
      dialog.showModal()
    }
    if (!buka && dialog.open) {
      dialog.close()
      if (asal.current?.isConnected) asal.current.focus()
    }
  }, [buka])

  useEffect(() => {
    if (buka) ref.current.focus()
  }, [buka, tahap])

  function tutup() {
    setTahap({ nama: 'pilih' })
    onTutup()
  }

  return (
    <dialog
      ref={ref}
      className="pl-dialog"
      tabIndex={-1}
      data-tahap={tahap.katalog ? 'detail' : tahap.nama}
      aria-label={tahap.katalog ? 'Tambah barang' : undefined}
      aria-labelledby={tahap.katalog ? undefined : 'pl-judul'}
      onCancel={(event) => {
        event.preventDefault()
        if (!tahap.katalog) tutup()
      }}
      onClick={(event) => {
        if (event.target === ref.current) tutup()
      }}
    >
      {buka ? (
        <Isi
          key={item.uid}
          item={item}
          tahap={tahap}
          setTahap={setTahap}
          onTutup={tutup}
          onPilih={async (barang) => {
            await onPilih(barang)
            setTahap({ nama: 'pilih' })
          }}
        />
      ) : null}
    </dialog>
  )
}
