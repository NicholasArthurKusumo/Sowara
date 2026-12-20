import { useEffect, useRef, useState } from 'react'
import { BarisKunci, Tahapan } from '../components/akun/Auth.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import DetailTambah from '../components/akun/DetailTambah.jsx'
import Goresan from '../components/akun/Goresan.jsx'
import FilterKategori from '../components/FilterKategori.jsx'
import Ikon from '../components/ui/Ikon.jsx'
import { GalatForm, IsiTombol, PesanKosong } from '../components/ui/Status.jsx'
import { FotoBarang } from '../components/barang/Foto.jsx'
import * as api from '../lib/apiSowara.js'
import { badanBarang, daftarkanBarang, daftarkanSemua } from '../lib/barangBaru.js'
import { alasanSelesai } from '../lib/kunci.js'
import { pindah } from '../lib/router.jsx'
import { PESAN_KOSONG_DAFTAR, PESAN_SUKSES_BARANG, PESAN_SUKSES_SELESAI, PESAN_TAK_DITEMUKAN, bisaBersihkan, jalankanAmanAsync, keadaanDaftar } from '../lib/status.js'
import { umumkan, useOnline, useStagger } from '../lib/useStatus.js'
import { barisBaru, bolehGerak, dalamLayar, persegiAwal, terbangkan, terlihat } from '../lib/terbang.js'
import { simpanWarung } from '../services/auth.js'
import { hapusDariDaftar } from '../services/barang.js'
import { bacaIsianBarang, labelKategori, saringKatalog } from '../services/daftarBarang.js'
import { cariKatalog } from '../services/katalog.js'
import { barangStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

function IkonKeranjang() {
  return (
    <svg className="ob-keranjang" viewBox="0 0 64 64" fill="none" stroke="#07352f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20 26l8-15M44 26l-8-15M8 26h48" />
      <path d="M12 26l4.2 26.2a4 4 0 0 0 4 3.3h23.6a4 4 0 0 0 4-3.3L52 26" />
      <path d="M26 34v13M32 34v13M38 34v13" />
    </svg>
  )
}

function IkonKotak() {
  return (
    <svg className="ob-kotak" viewBox="0 0 40 40" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M20 5l15 7v16l-15 7-15-7V12z" fill="#d9a066" stroke="#07352f" />
      <path d="M5 12l15 7 15-7M20 19v16" fill="none" stroke="#07352f" />
    </svg>
  )
}

const URUTAN = '.ob-kepala, .ob-cari, .ob-grid > li:nth-child(-n+6), .ob-panel'

export default function OnboardingBarang() {
  const barang = useStore(barangStore)
  const [cari, setCari] = useState('')
  const [kategori, setKategori] = useState(null)
  const [lihat, setLihat] = useState(null)
  const [kurang, setKurang] = useState(false)
  const [tertunda, setTertunda] = useState(null)
  const [bermain, setBermain] = useState(null)
  const [terbang, setTerbang] = useState(null)
  const terakhir = useRef(null)
  const sebelum = useRef(new Set())
  const daftarRef = useRef(null)
  const akar = useRef(null)
  const [sibuk, setSibuk] = useState(false)
  const [galatSimpan, setGalatSimpan] = useState(false)
  const [progres, setProgres] = useState('')
  const [gagal, setGagal] = useState({})
  const beres = useRef(new Set())
  const online = useOnline()
  const dipilih = new Set(barang.map((b) => b.produkId))
  const tampil = saringKatalog(cari, kategori)
  const katalog = lihat ? cariKatalog(lihat) : null
  const hitung = barang.length - (terbang ? 1 : 0)
  const alasan = alasanSelesai(hitung) ?? (online ? null : 'Butuh internet untuk menyimpan barang.')
  const keadaanGrid = keadaanDaftar({ jumlah: tampil.length, kueri: cari, kategori })
  useStagger(akar, URUTAN)

  useEffect(() => {
    if (lihat === null && terakhir.current) {
      const id = terakhir.current
      const terdaftar = barangStore.ambil().some((b) => b.produkId === id)
      document.querySelector(terdaftar ? `[data-ubah="${id}"]` : `[data-item="${id}"]`)?.focus()
    }
  }, [lihat])

  useEffect(() => {
    if (tertunda === null || lihat !== null) return undefined
    const jeda = setTimeout(() => {
      setBermain(tertunda)
      setTertunda(null)
    }, 60)
    return () => clearTimeout(jeda)
  }, [tertunda, lihat])

  useEffect(() => {
    if (bermain === null) return undefined
    const jeda = setTimeout(() => setBermain(null), 720)
    return () => clearTimeout(jeda)
  }, [bermain])

  useEffect(() => {
    if (!terbang || lihat !== null) return undefined
    let batal = null
    const jeda = setTimeout(() => {
      const baris = document.querySelector(`[data-ubah="${terbang.id}"]`)?.closest('.ob-item')
      const daftar = daftarRef.current
      if (daftar && baris) {
        const a = daftar.getBoundingClientRect()
        const b = baris.getBoundingClientRect()
        if (b.bottom > a.bottom) daftar.scrollTop += b.bottom - a.bottom
        else if (b.top < a.top) daftar.scrollTop -= a.top - b.top
      }
      const ke = baris?.querySelector('.ob-item-foto')?.getBoundingClientRect()
      let dari = terbang.dari
      if (!dari || !terlihat(dari, window.innerWidth, window.innerHeight)) {
        dari = document.querySelector(`[data-item="${terbang.id}"]`)?.closest('.ob-kartu')?.querySelector('.ob-foto')?.getBoundingClientRect() ?? null
        if (dari && !terlihat(dari, window.innerWidth, window.innerHeight)) dari = null
      }
      if (!ke || !dari || !terbang.src || !dalamLayar(ke, window.innerWidth, window.innerHeight)) {
        setTerbang(null)
        return
      }
      batal = terbangkan({ src: terbang.src, dari: persegiAwal(dari), ke, onSelesai: () => setTerbang(null) })
    }, 30)
    return () => {
      clearTimeout(jeda)
      batal?.()
    }
  }, [terbang, lihat])

  useEffect(() => {
    const daftar = daftarRef.current
    const baris = daftar?.querySelector('.ob-item')
    if (!daftar) return undefined
    if (!baris) {
      daftar.style.removeProperty('--baris')
      return undefined
    }
    const ukur = () => daftar.style.setProperty('--baris', `${baris.offsetHeight}px`)
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(baris)
    return () => pengamat.disconnect()
  }, [barang.length, lihat])

  function buka(produkId) {
    beres.current.delete(produkId)
    setGagal((lama) => Object.fromEntries(Object.entries(lama).filter(([id]) => id !== produkId)))
    terakhir.current = produkId
    sebelum.current = new Set(dipilih)
    setLihat(produkId)
  }

  async function selesai() {
    if (sibuk) return
    if (alasan) {
      setKurang(true)
      document.querySelector('.ob-tombol:not(:disabled)')?.focus()
      return
    }
    setGalatSimpan(false)
    setSibuk(true)
    const sisa = barang.filter((b) => !beres.current.has(b.produkId) && cariKatalog(b.produkId))
    const kirimSemua = await daftarkanSemua(
      sisa.map((b) => ({ id: b.produkId })),
      ({ id }) => daftarkanBarang(badanBarang(cariKatalog(id), bacaIsianBarang(id)), api),
      (ke, dari) => setProgres(`Menyimpan barang ${ke} dari ${dari} ...`),
    )
    kirimSemua.berhasil.forEach((id) => beres.current.add(id))
    setGagal(kirimSemua.gagal)
    setProgres('')
    const jumlahGagal = Object.keys(kirimSemua.gagal).length
    if (jumlahGagal) {
      setSibuk(false)
      umumkan(`${jumlahGagal} barang gagal disimpan.`)
      return
    }
    const hasil = await jalankanAmanAsync(async () => simpanWarung({ onboardingSelesai: true }))
    setSibuk(false)
    if (hasil.galat) {
      setGalatSimpan(true)
      return
    }
    umumkan(PESAN_SUKSES_SELESAI)
    pindah('/beranda')
  }

  if (katalog) {
    return (
      <DetailTambah
        key={katalog.produkId}
        katalog={katalog}
        onSelesai={(info) => {
          setKurang(false)
          const baru = barisBaru(sebelum.current, new Set(barangStore.ambil().map((b) => b.produkId)))
          if (baru.includes(katalog.produkId)) {
            umumkan(PESAN_SUKSES_BARANG)
            if (bolehGerak()) {
              setTertunda(katalog.produkId)
              setTerbang({ id: katalog.produkId, dari: info?.dari ?? null, src: info?.src ?? katalog.foto })
            }
          }
          setLihat(null)
        }}
        onBatal={() => setLihat(null)}
      />
    )
  }

  return (
    <main className="ob" ref={akar}>
      <Goresan bentuk="kananAtas" sekali kunci="barang-kanan" />
      <Goresan bentuk="kiriBawah" sekali kunci="barang-kiri" tunda="0.25s" />
      <header className="ob-kepala">
        <BackButton dari="/onboarding/barang" />
        <h1 className="au-judul">DAFTAR</h1>
        <div className="ob-ket">
          <p className="ob-sub">Buat akun untuk warungmu. Hanya butuh satu menit.</p>
          <Tahapan aktif={3} />
        </div>
      </header>
      <div className="ob-cari">
        <label htmlFor="ob-cari" className="sr-only">
          Cari barang
        </label>
        <input
          id="ob-cari"
          type="search"
          className="ob-cari-isi"
          placeholder="Ketikkan item yang ingin dicari"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      </div>
      <FilterKategori nilai={kategori} onUbah={setKategori} />
      <ul className="ob-grid">
        {keadaanGrid !== 'isi' ? (
          <PesanKosong
            as="li"
            kelas="ob-kosong"
            pesan={PESAN_TAK_DITEMUKAN}
            label={bisaBersihkan({ kueri: cari, kategori }) ? 'Hapus pencarian' : undefined}
            onKlik={() => {
              setCari('')
              setKategori(null)
            }}
          />
        ) : null}
        {tampil.map((k) => {
          const terdaftar = dipilih.has(k.produkId) && k.produkId !== tertunda
          return (
            <li key={k.produkId} className="ob-kartu" data-terdaftar={terdaftar ? '' : undefined} data-main={bermain === k.produkId ? '' : undefined}>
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
                  data-item={k.produkId}
                  disabled={terdaftar}
                  aria-disabled={terdaftar ? 'true' : undefined}
                  aria-label={terdaftar ? `${k.nama}, sudah terdaftar` : `${k.nama}: Tambah ke Daftar Barang`}
                  onClick={() => buka(k.produkId)}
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
      <section className="ob-panel" aria-labelledby="ob-judul-panel" aria-busy={sibuk}>
        <div className="ob-panel-kepala">
          <img src="/assets/akun/keranjang-panel.svg" alt="" width="37" height="33" />
          <h2 id="ob-judul-panel">
            Daftar Item yang sudah terdaftar<span className="ob-hitung"> ({hitung})</span>
          </h2>
        </div>
        <ul className="ob-terdaftar" ref={daftarRef}>
          {barang.length === 0 ? <PesanKosong as="li" kelas="ob-kosong ob-kosong-panel" pesan={PESAN_KOSONG_DAFTAR} /> : null}
          {barang.map((b) => {
            const k = cariKatalog(b.produkId)
            if (!k) return null
            return (
              <li key={b.id} className="ob-item" data-menunggu={terbang?.id === b.produkId ? '' : undefined} data-gagal={gagal[b.produkId] ? '' : undefined}>
                <div className="ob-item-dalam">
                  <FotoBarang item={k} kelas="ob-item-foto" />
                  <div className="ob-item-teks">
                    <button type="button" className="ob-item-buka" data-ubah={b.produkId} aria-label={`Ubah detail ${k.nama}`} onClick={() => buka(b.produkId)}>
                      <span className="ob-label">{labelKategori(k.kategori[0])}</span>
                      <span className="ob-nama">{k.nama}</span>
                    </button>
                    <button
                      type="button"
                      className="ob-batal"
                      data-batal={b.produkId}
                      aria-label={`Batalkan ${k.nama}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        hapusDariDaftar([b.id])
                      }}
                    >
                      Batalkan
                    </button>
                  </div>
                </div>
                {gagal[b.produkId] ? (
                  <p className="ob-item-galat" role="alert">
                    Gagal disimpan: {gagal[b.produkId]}
                    <button type="button" disabled={sibuk} onClick={selesai}>
                      Coba lagi
                    </button>
                  </p>
                ) : null}
              </li>
            )
          })}
        </ul>
        {progres ? (
          <p className="ob-progres" role="status">
            {progres}
          </p>
        ) : null}
        <BarisKunci id="alasan-selesai" teks={alasan} peringatan={kurang}>
          <button type="button" className="ob-selesai" disabled={sibuk} aria-disabled={alasan ? 'true' : undefined} aria-describedby={alasan ? 'alasan-selesai' : undefined} onClick={selesai}>
            <IsiTombol sibuk={sibuk}>Selesaikan Pendaftaran ({hitung})</IsiTombol>
          </button>
        </BarisKunci>
        {galatSimpan ? <GalatForm onUlang={selesai} /> : null}
      </section>
    </main>
  )
}
