import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import Chip from '../components/beranda/Chip.jsx'
import KartuAntrean from '../components/beranda/KartuAntrean.jsx'
import KartuHasil from '../components/beranda/KartuHasil.jsx'
import { KartuMengolah, KartuRingkasan } from '../components/beranda/KartuHariIni.jsx'
import KartuMikrofon from '../components/beranda/KartuMikrofon.jsx'
import GantiItem from '../components/detail/GantiItem.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import * as api from '../lib/apiSowara.js'
import { drafStore, teksStore } from '../lib/drafStore.js'
import { buatId } from '../lib/format.js'
import { AWAL, BATAS_DIAM_MS, kartuMesin, tampilanKartu } from '../lib/kartuMesin.js'
import { kirim } from '../lib/pengirim.js'
import { keputusanOtomatis } from '../lib/konfirmasiOtomatis.js'
import { bacaTanda, simpanPilihan } from '../lib/pilihBarang.js'
import { bolehGerak } from '../lib/gerak.js'
import { bisaDikirim, siapkanItem, susunAntrean, tanggalPanjang, terapkanBarang, tanggalWib, waktuWib } from '../lib/transaksiAturan.js'
import { umumkan, useOnline } from '../lib/useStatus.js'
import { useStore } from '../store/buatStore.js'
import { pengaturanStore, warungStore } from '../store/index.js'
import { transcribe } from '../transcribe.js'
import { useRecorder } from '../useRecorder.js'

const DATA_AWAL = { barang: [], antrean: [], kelompok: [], ringkasan: null, siap: false, galat: '' }

async function ambilData() {
  const hariIni = tanggalWib()
  const [barang, antrean, ringkasan] = await Promise.all([
    api.daftarBarang(),
    api.daftarAntrean(),
    api.ringkasanHari(hariIni),
  ])
  const tanggal = [...new Set([hariIni, ...antrean.map((b) => b.waktu.slice(0, 10))])]
  const harian = await Promise.all(tanggal.map(api.transaksiHarian))
  return { barang, antrean, ringkasan, kelompok: harian.flatMap((h) => h.kelompok), siap: true, galat: '' }
}

export default function Beranda() {
  const warung = useStore(warungStore)
  const online = useOnline()
  const rekam = useRecorder({ berhentiSaatDiam: false })
  const draf = useSyncExternalStore(drafStore.langganan, drafStore.ambil)
  const [kartu, kerjakan] = useReducer(kartuMesin, AWAL)
  const [data, setData] = useState(DATA_AWAL)
  const [galatMik, setGalatMik] = useState('')
  const [pesanAntrean, setPesanAntrean] = useState('')
  const [sibukBaris, setSibukBaris] = useState(null)
  const [hapus, setHapus] = useState(false)
  const [ganti, setGanti] = useState(null)
  const [sentuhan, setSentuhan] = useState(0)
  const urutan = useRef(0)
  const antreanRef = useRef(null)

  const muat = useCallback(async () => {
    const nomor = ++urutan.current
    try {
      const baru = await ambilData()
      if (nomor === urutan.current) setData(baru)
    } catch (galat) {
      if (nomor === urutan.current) setData((lama) => ({ ...lama, galat: galat.message }))
    }
  }, [])

  const ubahHasil = useCallback((kelompokId, ubah) => kerjakan({ tipe: 'ubah', kelompokId, ubah }), [])

  const kirimKelompok = useCallback(
    async (kelompokId) => {
      ubahHasil(kelompokId, (h) => ({ ...h, mengirim: true, pesan: '' }))
      try {
        const terkirim = await kirim(kelompokId)
        ubahHasil(kelompokId, (h) => ({
          ...h,
          mengirim: false,
          items: h.items.map((item) => {
            const cocok = terkirim.find((t) => t.uid === item.uid)
            return cocok ? { ...item, id: cocok.baris.id, alasanServer: cocok.baris.alasan } : item
          }),
        }))
        return terkirim
      } catch (galat) {
        ubahHasil(kelompokId, (h) => ({ ...h, mengirim: false, pesan: `Belum masuk antrean. ${galat.message}` }))
        return false
      }
    },
    [ubahHasil],
  )

  useEffect(() => {
    if (!online) return
    Promise.all(Object.keys(drafStore.ambil()).map(kirimKelompok)).then(muat)
  }, [online, muat, kirimKelompok])

  const tampilan = tampilanKartu({ ...kartu, sibuk: kartu.sibuk || rekam.status === 'mengirim' })

  useEffect(() => {
    if (tampilan !== 'hasil' || hapus || ganti) return undefined
    const jeda = setTimeout(() => kerjakan({ tipe: 'tutup' }), BATAS_DIAM_MS)
    return () => clearTimeout(jeda)
  }, [tampilan, hapus, ganti, sentuhan, kartu.hasil?.kelompokId])

  async function konfirmasiOtomatis(kelompokId, items, terkirim) {
    if (!data.barang.length) return
    const gabung = items.map((item) => {
      const cocok = terkirim.find((t) => t.uid === item.uid)
      return cocok ? { ...item, id: cocok.baris.id, alasanServer: cocok.baris.alasan } : item
    })
    const keputusan = keputusanOtomatis({ aktif: pengaturanStore.ambil().konfirmasiOtomatis, kelompokId, items: gabung, barang: data.barang })
    if (!keputusan) return
    try {
      const jawaban = await api.konfirmasiAntrean(keputusan)
      if (!jawaban.tersimpan) return
      const semua = Boolean(keputusan.kelompokId) && !jawaban.dilewati.length
      const info = semua ? 'Dikonfirmasi otomatis.' : `${jawaban.tersimpan} baris dikonfirmasi otomatis. Sisanya menunggu konfirmasimu.`
      umumkan(info)
      ubahHasil(kelompokId, (h) => ({ ...h, terkonfirmasi: semua, info, pesan: '' }))
    } catch (galat) {
      ubahHasil(kelompokId, (h) => ({ ...h, pesan: `Konfirmasi otomatis gagal, transaksi tetap di antrean. ${galat.message}` }))
    }
  }

  async function proses(teks) {
    setGalatMik('')
    kerjakan({ tipe: 'olah' })
    try {
      const hasil = await api.ekstraksi(teks)
      const items = siapkanItem(hasil.transaksi)
      if (!items.length) {
        setGalatMik(
          hasil.transaksi.length
            ? 'Tidak ada yang perlu dicatat.'
            : 'Tidak ada transaksi yang terdengar. Coba ucapkan lagi.',
        )
        kerjakan({ tipe: 'gagal' })
        return
      }
      const kelompokId = globalThis.crypto?.randomUUID?.() ?? buatId('k')
      drafStore.simpan({ kelompokId, teks, waktu: waktuWib(), items })
      teksStore.simpan(kelompokId, teks)
      kerjakan({ tipe: 'hasil', hasil: { kelompokId, teks, items, terkonfirmasi: false, mengirim: false, pesan: '' } })
      const terkirim = await kirimKelompok(kelompokId)
      if (terkirim) await konfirmasiOtomatis(kelompokId, items, terkirim)
      await muat()
    } catch (galat) {
      setGalatMik(galat.message)
      kerjakan({ tipe: 'gagal' })
    }
  }

  const prosesRekaman = useRef(proses)
  useEffect(() => {
    prosesRekaman.current = proses
  })

  useEffect(() => {
    if (rekam.result) prosesRekaman.current(rekam.result.text)
  }, [rekam.result])

  async function prosesBerkas(berkas) {
    setGalatMik('')
    kerjakan({ tipe: 'olah' })
    try {
      const jawaban = await transcribe(berkas)
      if (!jawaban.text?.trim()) throw new Error('Tidak ada kata yang terdengar jelas dari rekaman itu.')
      await proses(jawaban.text)
    } catch (galat) {
      setGalatMik(galat.message)
      kerjakan({ tipe: 'gagal' })
    }
  }

  async function konfirmasi(kelompokId, ids) {
    setSibukBaris(kelompokId ?? `id-${ids[0]}`)
    setPesanAntrean('')
    try {
      if (kelompokId) await kirim(kelompokId)
      const jawaban = await api.konfirmasiAntrean(kelompokId ? { kelompokId } : { ids })
      if (jawaban.dilewati.length) {
        const alasan = `Sebagian belum bisa dikonfirmasi: ${[...new Set(jawaban.dilewati.map((d) => d.alasan))].join('; ')}`
        setPesanAntrean(alasan)
        ubahHasil(kelompokId, (h) => ({ ...h, pesan: alasan }))
      } else {
        umumkan('Transaksi sudah tercatat.')
        ubahHasil(kelompokId, (h) => ({ ...h, terkonfirmasi: true, pesan: '' }))
      }
    } catch (galat) {
      setPesanAntrean(galat.message)
      ubahHasil(kelompokId, (h) => ({ ...h, pesan: galat.message }))
    }
    await muat()
    setSibukBaris(null)
  }

  async function tutup() {
    const { kelompokId } = kartu.hasil
    const perluKirim = (drafStore.ambil()[kelompokId]?.items ?? []).some(bisaDikirim)
    if (perluKirim && !(await kirimKelompok(kelompokId))) return
    kerjakan({ tipe: 'tutup' })
    muat()
  }

  async function hapusHasil() {
    const { kelompokId, items } = kartu.hasil
    setHapus(false)
    try {
      if (items.some((i) => i.id)) await api.hapusKelompok(kelompokId)
      drafStore.buang(kelompokId)
      kerjakan({ tipe: 'tutup' })
    } catch (galat) {
      ubahHasil(kelompokId, (h) => ({ ...h, pesan: galat.message }))
    }
    muat()
  }

  async function pilihJenis(uid, jenis) {
    const { kelompokId } = kartu.hasil
    drafStore.ubahItem(kelompokId, uid, { jenis })
    ubahHasil(kelompokId, (h) => ({ ...h, items: h.items.map((i) => (i.uid === uid ? { ...i, jenis } : i)) }))
    await kirimKelompok(kelompokId)
    muat()
  }

  async function pilihBarang(barang) {
    const { kelompokId } = kartu.hasil
    const baris = await simpanPilihan(kelompokId, ganti, barang)
    ubahHasil(kelompokId, (h) => ({
      ...h,
      items: h.items.map((i) => (i.uid === ganti.uid ? { ...i, ...terapkanBarang(i, barang), alasanServer: baris?.alasan ?? null } : i)),
    }))
    if (!ganti.id) await kirimKelompok(kelompokId)
    await muat()
    setGanti(null)
    umumkan(`Barang diganti ke ${barang.nama}.`)
  }

  function tekanMik() {
    if (rekam.status === 'merekam') {
      rekam.stop()
      return
    }
    setGalatMik('')
    rekam.start()
  }

  function keAntrean() {
    antreanRef.current.scrollIntoView({ behavior: bolehGerak() ? 'smooth' : 'auto', block: 'start' })
    antreanRef.current.focus({ preventScroll: true })
  }

  let keadaanMik = 'siap'
  if (rekam.status === 'merekam') keadaanMik = 'merekam'
  else if (tampilan === 'mengolah') keadaanMik = 'tunggu'
  else if (!online) keadaanMik = 'offline'

  const grup = susunAntrean(data.antrean, draf, data.kelompok, data.barang, bacaTanda())
  const sentuh = () => setSentuhan((n) => n + 1)

  return (
    <div className="br gerak-daftar">
      <header className="br-kepala">
        <h1>
          Hai <span>Juragan</span>
        </h1>
        <p>
          <img src="/assets/beranda/toko.svg" alt="Toko" />
          {warung.nama}
        </p>
        <p>
          <img src="/assets/beranda/kalender-kepala.svg" alt="Tanggal" />
          {tanggalPanjang(waktuWib())}
        </p>
      </header>

      <div className="br-atas">
        <KartuMikrofon
          keadaan={keadaanMik}
          meminta={rekam.status === 'meminta'}
          galat={galatMik || rekam.error}
          onTekan={tekanMik}
          onTeks={proses}
          onBerkas={prosesBerkas}
        />
        <div className="br-kanan" data-chip={data.siap || undefined}>
          {data.siap ? (
            <Chip habis={data.barang.some((b) => b.stok <= 0)} belum={grup.length} onSekarang={keAntrean} />
          ) : null}
          <div
            className="br-varian"
            key={tampilan === 'hasil' ? kartu.hasil.kelompokId : `${tampilan}-${Boolean(data.ringkasan)}`}
            onPointerDown={sentuh}
            onKeyDown={sentuh}
          >
            {tampilan === 'mengolah' ? <KartuMengolah /> : null}
            {tampilan === 'ringkasan' ? (
              <KartuRingkasan ringkasan={data.ringkasan} galat={data.galat} onUlang={muat} />
            ) : null}
            {tampilan === 'hasil' ? (
              <KartuHasil
                hasil={kartu.hasil}
                barang={data.barang}
                onKonfirmasi={() => konfirmasi(kartu.hasil.kelompokId)}
                onTutup={tutup}
                onHapus={() => setHapus(true)}
                onJenis={pilihJenis}
                onPilihBarang={setGanti}
              />
            ) : null}
          </div>
        </div>
      </div>

      <KartuAntrean
        ref={antreanRef}
        grup={grup}
        siap={data.siap}
        sibuk={sibukBaris}
        pesan={pesanAntrean}
        galat={data.galat}
        onUlang={muat}
        onKonfirmasi={(g) => konfirmasi(g.kelompokId, g.ids)}
      />

      <GantiItem item={ganti} onTutup={() => setGanti(null)} onPilih={pilihBarang} />

      <Dialog
        terbuka={hapus}
        onTutup={() => setHapus(false)}
        judul="Hapus transaksi ini?"
        kelas="br-dialog"
        kaki={
          <>
            <button type="button" className="br-tombol br-tombol-krem" data-fokus onClick={() => setHapus(false)}>
              Batal
            </button>
            <button type="button" className="br-tombol br-tombol-pink" onClick={hapusHasil}>
              Ya, hapus
            </button>
          </>
        }
      >
        <p>Semua barang dari ucapan ini akan dibuang dari antrean.</p>
      </Dialog>
    </div>
  )
}
