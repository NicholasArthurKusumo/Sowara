import { useEffect, useId, useRef, useState } from 'react'
import Goresan from './Goresan.jsx'
import { BarisKunci } from './Auth.jsx'
import { IsiTombol } from '../ui/Status.jsx'
import BackButton from '../ui/BackButton.jsx'
import { alasanDetail } from '../../lib/kunci.js'
import { FotoMerek } from '../barang/Foto.jsx'
import { DESKRIPSI } from '../../services/deskripsi.js'
import { bacaIsianBarang, labelKategori, simpanIsianBarang } from '../../services/daftarBarang.js'
import { uraiAngka } from '../../lib/format.js'

const BIDANG = ['hargaBeli', 'harga', 'stok']

function teks(nilai) {
  return nilai == null ? '' : String(nilai).replace('.', ',')
}

const BATAS_PERBESAR = 2.5

export function FotoKepala({ item }) {
  const kotak = useRef(null)
  const asli = useRef(null)
  const [cukup, setCukup] = useState(true)
  const [gagal, setGagal] = useState(false)
  const [siap, setSiap] = useState(false)

  const periksa = () => {
    const el = kotak.current
    const n = asli.current
    if (!el || !n) return
    const skala = Math.max(el.clientWidth / n.w, el.clientHeight / n.h)
    setCukup(skala <= BATAS_PERBESAR)
  }

  useEffect(() => {
    const el = kotak.current
    if (!el) return undefined
    const pengamat = new ResizeObserver(periksa)
    pengamat.observe(el)
    return () => pengamat.disconnect()
  })

  if (!item.foto || gagal) {
    return (
      <div className="dt-foto" ref={kotak} aria-hidden="true">
        <span className="foto-kosong dt-foto-asli">{item.nama}</span>
      </div>
    )
  }

  return (
    <div className="dt-foto" ref={kotak} data-kabur={cukup ? undefined : ''} data-memuat={siap ? undefined : ''} aria-hidden="true">
      {cukup ? null : <img className="dt-foto-kabur" src={item.foto} alt="" />}
      <img
        className="dt-foto-asli"
        src={item.foto}
        alt=""
        onLoad={(e) => {
          asli.current = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }
          periksa()
          setSiap(true)
        }}
        onError={() => setGagal(true)}
      />
    </div>
  )
}

function periksaAngka(nilai) {
  if (String(nilai).trim() === '') return 'Wajib diisi.'
  return Number.isNaN(uraiAngka(nilai)) ? 'Isi angka 0 atau lebih, misalnya 2,5.' : null
}

export function Isian({ label, galat, ...sisa }) {
  const id = useId()
  return (
    <div className="dt-isian">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="dt-input"
        aria-invalid={galat ? 'true' : undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        {...sisa}
      />
      {galat ? (
        <p id={`${id}-galat`} className="dt-galat" role="alert">
          {galat}
        </p>
      ) : null}
    </div>
  )
}

function BarisMerek({ nama, gambar, nilai, galat, umum, galatUmum, lain, onTambah, onHapus, onUbah, onUbahUmum, onAlihLain }) {
  const aktif = nilai !== undefined
  return (
    <li className="dt-merek" data-aktif={aktif ? '' : undefined}>
      <div className="dt-merek-dalam">
        <div className="dt-merek-gambar">{gambar}</div>
        <div className="dt-merek-isi">
          <div className="dt-merek-kepala">
            <p className="dt-merek-nama">{nama}</p>
            {aktif ? (
              <button type="button" className="dt-tombol-kecil dt-tombol-hapus" onClick={onHapus} aria-label={`Hapus ${nama}`}>
                Hapus
              </button>
            ) : (
              <button type="button" className="dt-tombol-kecil" onClick={onTambah} aria-label={`Tambah ${nama}`}>
                Tambah
              </button>
            )}
          </div>
          {aktif ? (
            <div className="dt-isian-kisi">
              <Isian label="Harga Beli *" inputMode="decimal" value={nilai.hargaBeli} onChange={(e) => onUbah('hargaBeli', e.target.value)} galat={galat?.hargaBeli} />
              <Isian label="Satuan Barang *" value={umum.satuan} onChange={(e) => onUbahUmum('satuan', e.target.value)} galat={galatUmum.satuan} />
              <Isian label="Harga Jual *" inputMode="decimal" value={nilai.harga} onChange={(e) => onUbah('harga', e.target.value)} galat={galat?.harga} />
              <Isian label="Stok Saat ini *" inputMode="decimal" value={nilai.stok} onChange={(e) => onUbah('stok', e.target.value)} galat={galat?.stok} />
              {lain ? (
                <>
                  <Isian label="Satuan Lain" value={umum.satuanLain} onChange={(e) => onUbahUmum('satuanLain', e.target.value)} />
                  <Isian label="Jumlah per satuan" inputMode="decimal" value={umum.isiPerDus} onChange={(e) => onUbahUmum('isiPerDus', e.target.value)} galat={galatUmum.isiPerDus} />
                </>
              ) : null}
              <button type="button" className="dt-alih" aria-expanded={lain} onClick={onAlihLain}>
                {lain ? 'Sembunyikan satuan lain' : 'Tambah satuan lain'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </li>
  )
}

export default function DetailTambah({ katalog, onSelesai, onBatal, onKirim, halangan = null, awalIsian = null }) {
  const [sibuk, setSibuk] = useState(false)
  const awal = awalIsian ?? bacaIsianBarang(katalog.produkId)
  const polos = katalog.merek.length === 0
  const [baris, setBaris] = useState(() => {
    const isi = Object.fromEntries(awal.map((r) => [r.merekId ?? 'tanpa', { hargaBeli: teks(r.hargaBeli), harga: teks(r.harga), stok: teks(r.stok) }]))
    return polos && Object.keys(isi).length === 0 ? { tanpa: { hargaBeli: '', harga: '', stok: '' } } : isi
  })
  const [umum, setUmum] = useState(() => ({
    satuan: awal[0]?.satuan ?? katalog.satuan,
    satuanLain: awal[0]?.satuanLain ?? '',
    isiPerDus: teks(awal[0]?.isiPerDus),
  }))
  const [lain, setLain] = useState(() => Boolean(awal[0]?.satuanLain || awal[0]?.isiPerDus))
  const [galat, setGalat] = useState({ baris: {}, umum: {}, panel: null })
  const akar = useRef(null)
  const judul = useRef(null)
  const terkirim = useRef(false)
  const deskripsi = DESKRIPSI[katalog.produkId] ?? ''
  const panjang = katalog.nama.length
  const skala = panjang <= 10 ? 1 : panjang <= 14 ? 0.72 : 0.58

  useEffect(() => {
    judul.current?.focus()
  }, [])

  useEffect(() => {
    akar.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [galat])

  useEffect(() => {
    const tekan = (e) => {
      if (e.key === 'Escape') onBatal()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [onBatal])

  const tambah = (kunci) => setBaris((b) => ({ ...b, [kunci]: { hargaBeli: '', harga: '', stok: '' } }))
  const hapus = (kunci) =>
    setBaris((b) => {
      const sisa = { ...b }
      delete sisa[kunci]
      return sisa
    })
  const ubah = (kunci, bidang, nilai) => setBaris((b) => ({ ...b, [kunci]: { ...b[kunci], [bidang]: nilai } }))
  const ubahUmum = (bidang, nilai) => setUmum((u) => ({ ...u, [bidang]: nilai }))

  function simpan() {
    if (terkirim.current || halangan) return
    const kunci = Object.keys(baris)
    const baru = { baris: {}, umum: {}, panel: null }
    if (kunci.length === 0) baru.panel = 'Tambahkan minimal satu: Tanpa Merek atau salah satu merek.'
    if (kunci.length > 0 && !umum.satuan.trim()) baru.umum.satuan = 'Wajib diisi.'
    if (lain && umum.isiPerDus.trim() !== '') {
      const angka = uraiAngka(umum.isiPerDus)
      if (Number.isNaN(angka) || angka <= 0) baru.umum.isiPerDus = 'Isi angka lebih dari 0, misalnya 12.'
    }
    for (const k of kunci) {
      for (const bidang of BIDANG) {
        const pesan = periksaAngka(baris[k][bidang])
        if (pesan) baru.baris[k] = { ...baru.baris[k], [bidang]: pesan }
      }
    }
    setGalat(baru)
    if (baru.panel) akar.current?.querySelector('.dt-daftar .dt-tombol-kecil')?.focus()
    if (baru.panel || Object.keys(baru.umum).length || Object.keys(baru.baris).length) return
    const urut = ['tanpa', ...katalog.merek.map((m) => m.merekId)].filter((k) => k in baris)
    const isian = urut.map((k) => ({
        merekId: k === 'tanpa' ? null : k,
        hargaBeli: uraiAngka(baris[k].hargaBeli),
        harga: uraiAngka(baris[k].harga),
        stok: uraiAngka(baris[k].stok),
        satuan: umum.satuan.trim(),
        satuanLain: lain ? umum.satuanLain.trim() : '',
        isiPerDus: lain && umum.isiPerDus.trim() !== '' ? uraiAngka(umum.isiPerDus) : null,
      }))
    terkirim.current = true
    if (onKirim) {
      setSibuk(true)
      onKirim(isian).catch((e) => {
        terkirim.current = false
        setSibuk(false)
        setGalat({ baris: {}, umum: {}, panel: e.message })
      })
      return
    }
    simpanIsianBarang(katalog.produkId, isian)
    const kepala = akar.current?.querySelector('.dt-kepala')?.getBoundingClientRect()
    onSelesai({
      dari: kepala ? { left: kepala.left, top: kepala.top, width: kepala.width, height: kepala.height } : null,
      src: katalog.foto,
    })
  }

  const alasan = sibuk ? 'Menyimpan barang ...' : (halangan ?? alasanDetail({ baris, umum, lain }))
  const pertama = ['tanpa', ...katalog.merek.map((m) => m.merekId)].find((k) => k in baris)
  const bersama = {
    umum,
    lain,
    onUbahUmum: ubahUmum,
    onAlihLain: () => setLain((x) => !x),
  }

  return (
    <div className="dt" ref={akar}>
      <Goresan bentuk="detail" kelas="dt-coretan dt-coretan-a" tunda="0s" />
      <Goresan bentuk="detail" kelas="dt-coretan dt-coretan-b" tunda="0.5s" />
      <header className="dt-kepala">
        <FotoKepala item={katalog} />
        <div className="dt-kembali">
          <BackButton varian="detail" onKlik={onBatal} />
        </div>
      </header>
      <div className="dt-kiri">
        <h1 ref={judul} tabIndex={-1} className="dt-judul" style={{ '--skala': skala }}>
          {katalog.nama.toUpperCase()}
        </h1>
        {deskripsi ? <p className="dt-deskripsi">{deskripsi}</p> : null}
        <div className="dt-tag">
          <p>Tag:</p>
          <ul>
            {katalog.kategori.map((slug) => (
              <li key={slug}>{labelKategori(slug)}</li>
            ))}
          </ul>
        </div>
        <div className="dt-aksi">
          <BarisKunci id="alasan-detail" teks={alasan}>
            <button type="button" className="dt-tombol" onClick={simpan} aria-disabled={alasan ? 'true' : undefined} aria-describedby={alasan ? 'alasan-detail' : undefined}>
              <IsiTombol sibuk={sibuk}>Selesaikan Penambahan</IsiTombol>
            </button>
          </BarisKunci>
          <button type="button" className="dt-tombol" onClick={onBatal} disabled={sibuk}>
            Batalkan Penambahan
          </button>
        </div>
      </div>
      <section className="dt-panel" aria-labelledby="dt-judul-merek">
        <div className="dt-panel-kepala">
          <img src="/assets/akun/keranjang-panel.svg" alt="" width="37" height="33" />
          <h2 id="dt-judul-merek">Daftar Merek {katalog.nama}</h2>
        </div>
        {galat.panel ? (
          <p className="dt-galat dt-galat-panel" role="alert">
            {galat.panel}
          </p>
        ) : null}
        <ul className="dt-daftar">
          <BarisMerek
            nama="Tanpa Merek"
            gambar={<img className="dt-ikon-tanpa" src="/assets/akun/tanpa-merek.svg" alt="" width="50" height="50" />}
            nilai={baris.tanpa}
            galat={galat.baris.tanpa}
            galatUmum={pertama === 'tanpa' ? galat.umum : {}}
            onTambah={() => tambah('tanpa')}
            onHapus={() => hapus('tanpa')}
            onUbah={(bidang, nilai) => ubah('tanpa', bidang, nilai)}
            {...bersama}
          />
          {katalog.merek.map((m) => (
            <BarisMerek
              key={m.merekId}
              nama={m.nama}
              gambar={<FotoMerek merek={m} kelas="dt-merek-foto" />}
              nilai={baris[m.merekId]}
              galat={galat.baris[m.merekId]}
              galatUmum={pertama === m.merekId ? galat.umum : {}}
              onTambah={() => tambah(m.merekId)}
              onHapus={() => hapus(m.merekId)}
              onUbah={(bidang, nilai) => ubah(m.merekId, bidang, nilai)}
              {...bersama}
            />
          ))}
        </ul>
      </section>
    </div>
  )
}
