import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import GantiItem from '../components/detail/GantiItem.jsx'
import KartuItem from '../components/detail/KartuItem.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import Bergulir from '../components/ui/Bergulir.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import * as api from '../lib/apiSowara.js'
import { drafStore, teksStore } from '../lib/drafStore.js'
import { formatRupiah } from '../lib/format.js'
import { kirim } from '../lib/pengirim.js'
import { buatPenunda } from '../lib/penunda.js'
import { bacaTanda, simpanPilihan } from '../lib/pilihBarang.js'
import { pindah, Tautan } from '../lib/router.jsx'
import {
  alasanKonfirmasi,
  bisaDikirim,
  dariTersimpan,
  jamPendek,
  ringkasUang,
  susunAntrean,
  tanggalPanjang,
  tanggalWib,
  yakinItem,
} from '../lib/transaksiAturan.js'
import { umumkan, useOnline } from '../lib/useStatus.js'

const DATA_AWAL = { barang: [], antrean: [], kelompok: [], tersimpan: [], siap: false, galat: '' }
const JEDA_SUKSES = 1400

async function ambilData() {
  const [barang, antrean] = await Promise.all([api.daftarBarang(), api.daftarAntrean()])
  const tanggal = [...new Set([tanggalWib(), ...antrean.map((b) => b.waktu.slice(0, 10))])]
  const harian = await Promise.all(tanggal.map(api.transaksiHarian))
  return {
    barang,
    antrean,
    kelompok: harian.flatMap((h) => h.kelompok),
    tersimpan: harian.flatMap((h) => h.data),
    siap: true,
    galat: '',
  }
}

function Total({ judul, ikon, nilai, tanpaHarga, kunci }) {
  return (
    <div className="rinci-total">
      <img src={ikon} alt="" />
      <h2>{judul}</h2>
      <p>
        {nilai === null && tanpaHarga ? (
          'Harga beli belum diisi'
        ) : (
          <Bergulir nilai={nilai ?? 0} kunci={kunci} format={formatRupiah} />
        )}
      </p>
      {nilai !== null && tanpaHarga ? <small>Harga beli belum diisi untuk sebagian barang</small> : null}
    </div>
  )
}

export default function DetailTransaksi({ kunci }) {
  const online = useOnline()
  const draf = useSyncExternalStore(drafStore.langganan, drafStore.ambil)
  const [data, setData] = useState(DATA_AWAL)
  const [ubahan, setUbahan] = useState({})
  const [pesan, setPesan] = useState('')
  const [dilewati, setDilewati] = useState([])
  const [sibuk, setSibuk] = useState(false)
  const [sukses, setSukses] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [ganti, setGanti] = useState(null)
  const [dibuang, setDibuang] = useState(null)
  const urutan = useRef(0)
  const jamSukses = useRef(null)

  const muat = useCallback(async () => {
    const nomor = ++urutan.current
    try {
      const baru = await ambilData()
      if (nomor === urutan.current) setData(baru)
    } catch (galat) {
      if (nomor === urutan.current) setData((lama) => ({ ...lama, siap: true, galat: galat.message }))
    }
  }, [])

  const gagal = useCallback(
    (galat) => {
      setPesan(`Perubahan belum tersimpan. ${galat.message}`)
      setUbahan({})
      muat()
    },
    [muat],
  )

  const [simpanBaris] = useState(() =>
    buatPenunda(
      async (id, badan) => {
        const baris = await api.ubahBaris(id, badan)
        setData((lama) => ({ ...lama, antrean: lama.antrean.map((b) => (b.id === id ? baris : b)) }))
        setUbahan((lama) => {
          const sisa = Object.fromEntries(Object.entries(lama[id] ?? {}).filter(([k, v]) => (k === 'satuanBawaan' ? !('satuan' in badan) : badan[k] !== v)))
          return { ...lama, [id]: sisa }
        })
      },
      500,
      gagal,
    ),
  )

  const [kirimDrafnya] = useState(() =>
    buatPenunda(
      async (kelompokId) => {
        setSibuk(true)
        try {
          await kirim(kelompokId)
          await muat()
        } finally {
          setSibuk(false)
        }
      },
      500,
      (galat) => setPesan(`Belum masuk antrean. ${galat.message}`),
    ),
  )

  useEffect(() => {
    muat()
  }, [muat])

  useEffect(() => {
    if (online && (drafStore.ambil()[kunci]?.items ?? []).some(bisaDikirim)) kirimDrafnya.jadwal(kunci, {})
  }, [online, kunci, kirimDrafnya])

  useEffect(() => {
    const tuntas = () => simpanBaris.tuntaskan().catch(() => {})
    window.addEventListener('pagehide', tuntas)
    return () => {
      window.removeEventListener('pagehide', tuntas)
      clearTimeout(jamSukses.current)
      tuntas()
    }
  }, [simpanBaris])

  const grup = susunAntrean(data.antrean, draf, data.kelompok, data.barang, bacaTanda()).find((g) => g.kunci === kunci)
  const bisaUbah = (grup?.items ?? []).map((i) => ({ ...i, ...(i.id ? ubahan[i.id] : null) }))
  const terkunci = data.tersimpan.filter((t) => (t.kelompokId ?? `id-${t.id}`) === kunci).map(dariTersimpan)
  const items = [...terkunci, ...bisaUbah].sort((a, b) => (a.id ?? Infinity) - (b.id ?? Infinity))

  function ubah(item, bagian) {
    setPesan('')
    setDilewati([])
    if (item.id) {
      setUbahan((lama) => ({ ...lama, [item.id]: { ...lama[item.id], ...bagian } }))
      const { satuanBawaan: _, ...badan } = bagian
      simpanBaris.jadwal(item.id, badan)
      return
    }
    drafStore.ubahItem(kunci, item.uid, bagian)
    if ((drafStore.ambil()[kunci]?.items ?? []).some(bisaDikirim)) kirimDrafnya.jadwal(kunci, {})
  }

  async function pilihBarang(barang) {
    setPesan('')
    setDilewati([])
    await simpanBaris.tuntaskan()
    await simpanPilihan(kunci, ganti, barang)
    if (!ganti.id) {
      kirimDrafnya.jadwal(kunci, {})
      await kirimDrafnya.tuntaskan().catch(() => {})
    }
    await muat()
    setGanti(null)
    umumkan(`Barang diganti ke ${barang.nama}.`)
  }

  async function hapusItem(item) {
    if (items.length === 1) {
      setDialog(true)
      return
    }
    setPesan('')
    setDilewati([])
    if (!item.id) {
      drafStore.buangItem(kunci, [item.uid])
      return
    }
    setSibuk(true)
    setDibuang(item.uid)
    try {
      simpanBaris.batal(item.id)
      await api.hapusBaris(item.id)
    } catch (galat) {
      setPesan(galat.message)
    }
    await muat()
    setDibuang(null)
    setSibuk(false)
  }

  async function hapusSemua() {
    setDialog(false)
    setSibuk(true)
    try {
      const ids = grup?.ids ?? []
      ids.forEach(simpanBaris.batal)
      if (ids.length && grup.kelompokId) await api.hapusKelompok(grup.kelompokId)
      else await Promise.all(ids.map(api.hapusBaris))
      drafStore.buang(kunci)
      umumkan('Transaksi dihapus.')
      pindah('/beranda')
    } catch (galat) {
      setPesan(galat.message)
      setSibuk(false)
      muat()
    }
  }

  async function konfirmasi() {
    setSibuk(true)
    setPesan('')
    setDilewati([])
    try {
      await simpanBaris.tuntaskan()
      await kirimDrafnya.tuntaskan()
      if (drafStore.ambil()[kunci]) await kirim(kunci)
      const jawaban = await api.konfirmasiAntrean(grup.kelompokId ? { kelompokId: grup.kelompokId } : { ids: grup.ids })
      if (jawaban.dilewati.length) {
        const nama = new Map(items.map((i) => [i.id, i.barangNama ?? i.barangMentah ?? 'Barang']))
        setDilewati(jawaban.dilewati.map((d) => ({ ...d, nama: nama.get(d.id) ?? 'Barang' })))
        await muat()
        setSibuk(false)
        return
      }
      umumkan('Transaksi sudah tercatat.')
      setSukses(true)
      jamSukses.current = setTimeout(() => pindah('/beranda'), JEDA_SUKSES)
    } catch (galat) {
      setPesan(galat.message)
      await muat()
      setSibuk(false)
    }
  }

  const ada = items.length > 0
  const nomor =
    grup?.nomor ??
    data.kelompok.find((k) => k.kelompokId === kunci || k.ids.some((id) => items.some((i) => i.id === id)))?.nomor
  const hanyaDraf = ada && !items.some((i) => i.id)
  const waktu =
    grup?.waktu ??
    data.kelompok.find((k) => k.kelompokId === kunci || k.ids.some((id) => items.some((i) => i.id === id)))?.waktu
  const sudah = ada && !bisaUbah.length
  const yakin = items.every((i) => yakinItem(i, data.barang))
  const uang = ringkasUang(items, data.barang)
  const alasan = bisaUbah.length ? alasanKonfirmasi(bisaUbah, data.barang) : null
  const teks = draf[kunci]?.teks ?? teksStore.ambil(kunci)

  return (
    <div className="br rinci gerak-daftar">
      <BackButton onKlik={() => pindah('/beranda')} />
      <h1>Detail Transaksi</h1>

      {sukses ? (
        <section className="br-kartu rinci-keadaan" role="status">
          <h2>Transaksi sudah tercatat</h2>
          <p>Kembali ke Beranda ...</p>
        </section>
      ) : !data.siap && !ada ? (
        <div className="rinci-kerangka" aria-busy="true" aria-label="Memuat transaksi">
          <span />
          <span />
          <span />
        </div>
      ) : !ada ? (
        <section className="br-kartu rinci-keadaan">
          <h2>{data.galat ? 'Transaksi belum bisa dimuat' : 'Transaksi tidak ditemukan'}</h2>
          {data.galat ? (
            <>
              <p>{data.galat}</p>
              <button type="button" className="br-tombol br-tombol-krem" onClick={muat}>
                Coba lagi
              </button>
            </>
          ) : null}
          <Tautan ke="/beranda">Kembali ke Beranda</Tautan>
        </section>
      ) : (
        <>
          <div className="rinci-meta">
            <h2>{hanyaDraf ? 'Transaksi Baru' : nomor ? `Transaksi Ke - ${nomor}` : 'Transaksi'}</h2>
            {waktu ? (
              <>
                <p>
                  <img src="/assets/beranda/kalender.svg" alt="Tanggal" />
                  {tanggalPanjang(waktu)}
                </p>
                <p>
                  <img src="/assets/beranda/jam.svg" alt="Waktu" />
                  {jamPendek(waktu)}
                </p>
              </>
            ) : null}
            <span className="br-lencana" data-yakin={yakin}>
              {yakin ? 'Yakin' : 'Ragu'}
            </span>
          </div>

          {data.galat ? (
            <p className="br-galat" role="alert">
              {data.galat}
            </p>
          ) : null}
          {sudah ? <p className="rinci-catatan">Transaksi ini sudah dikonfirmasi</p> : null}

          <section className="br-kartu rinci-transkrip" aria-label="Ucapan">
            <p>{teks ? `“${teks}”` : 'Teks tidak tersedia'}</p>
          </section>

          <section className="br-kartu rinci-daftar" aria-label="Barang">
            <ul className="gerak-daftar">
              {items.map((item) => (
                <KartuItem
                  key={item.uid}
                  item={item}
                  barang={data.barang}
                  terkunci={item.terkunci}
                  sibuk={sibuk}
                  onUbah={ubah}
                  onGanti={setGanti}
                  onHapus={hapusItem}
                  keluar={dibuang === item.uid}
                  diam={items.length > 12}
                />
              ))}
            </ul>
          </section>

          {pesan ? (
            <p className="br-galat" role="alert">
              {pesan}
            </p>
          ) : null}
          {dilewati.length ? (
            <div className="br-galat" role="alert">
              <p>Barang ini belum bisa dikonfirmasi:</p>
              <ul>
                {dilewati.map((d) => (
                  <li key={d.id}>
                    {d.nama}: {d.alasan}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="rinci-bawah">
            <section className="br-kartu rinci-totals" aria-label="Total">
              <Total
                judul="Total Pembelian Barang"
                ikon="/assets/detail/total-beli.svg"
                nilai={uang.masuk}
                tanpaHarga={uang.tanpaHargaBeli}
                kunci={`total-beli-${kunci}`}
              />
              <Total judul="Total Penjualan Barang" ikon="/assets/detail/total-jual.svg" nilai={uang.keluar} kunci={`total-jual-${kunci}`} />
            </section>
            {sudah ? null : (
              <div className="rinci-tindakan">
                <button
                  type="button"
                  className="rinci-tombol rinci-tombol-besar rinci-tombol-gelap"
                  disabled={Boolean(alasan) || sibuk || !online}
                  aria-describedby={sibuk || alasan || !online ? 'rinci-alasan' : undefined}
                  onClick={konfirmasi}
                >
                  <img src="/assets/detail/konfirmasi.svg" alt="" />
                  Konfirmasi Transaksi
                </button>
                {sibuk || alasan || !online ? (
                  <p id="rinci-alasan" className="rinci-alasan">
                    {sibuk ? 'Menyimpan perubahan ...' : online ? alasan : 'Butuh internet untuk mengonfirmasi.'}
                  </p>
                ) : null}
                <button
                  type="button"
                  className="rinci-tombol rinci-tombol-besar rinci-tombol-pink"
                  disabled={sibuk}
                  onClick={() => setDialog(true)}
                >
                  <img src="/assets/detail/hapus-putih.svg" alt="" />
                  Hapus Transaksi
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <GantiItem item={ganti} onTutup={() => setGanti(null)} onPilih={pilihBarang} />

      <Dialog
        terbuka={dialog}
        onTutup={() => setDialog(false)}
        judul="Hapus transaksi ini?"
        kelas="br-dialog"
        kaki={
          <>
            <button type="button" className="br-tombol br-tombol-krem" data-fokus onClick={() => setDialog(false)}>
              Batal
            </button>
            <button type="button" className="br-tombol br-tombol-pink" onClick={hapusSemua}>
              Ya, hapus
            </button>
          </>
        }
      >
        <p>Semua barang yang belum dikonfirmasi dari ucapan ini akan dibuang.</p>
      </Dialog>
    </div>
  )
}
