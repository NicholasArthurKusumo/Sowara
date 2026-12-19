import { useEffect, useRef, useState } from 'react'
import { useStagger } from '../lib/useStatus.js'
import PanelMikrofon from '../components/beranda/PanelMikrofon.jsx'
import DaftarAntrean from '../components/beranda/DaftarAntrean.jsx'
import PenjualanHariIni from '../components/beranda/PenjualanHariIni.jsx'
import DialogAturBarang from '../components/DialogAturBarang.jsx'
import DialogKelolaBarang from '../components/barang/DialogKelolaBarang.jsx'
import { terapkanKelola, useDaftarBarang } from '../services/barang.js'
import Tombol from '../components/ui/Tombol.jsx'
import { useRecorder } from '../useRecorder.js'
import { ekstrak } from '../services/ekstraksi.js'
import {
  aturCatatan,
  butuhPengaturan,
  cocokkanUlang,
  hapus,
  konfirmasi,
  konfirmasiSemuaJelas,
  pilihKandidat,
  pulihkan,
  tambahDariEkstraksi,
} from '../services/antrean.js'
import { antreanStore, penjualanStore, warungStore } from '../store/index.js'
import { tampilkan, tutup } from '../store/notifikasi.js'
import { awalHari } from '../lib/format.js'
import { useStore } from '../store/buatStore.js'

const PAKSA = {
  mendengarkan: 'mendengarkan',
  memuat: 'memuat',
  'tidak-jelas': 'tidak_jelas',
  izin: 'izin',
}

function bacaPaksa() {
  if (!import.meta.env.DEV) return null
  const nama = new URLSearchParams(window.location.search).get('state')
  return PAKSA[nama] ?? null
}

const URUTAN = ':scope > .beranda-atas > *, :scope > :not(.beranda-atas):not(dialog)'

export default function Beranda() {
  const akar = useRef(null)
  useStagger(akar, URUTAN, 'layar')
  const warung = useStore(warungStore)
  const antrean = useStore(antreanStore)
  const daftarBarang = useDaftarBarang()
  const penjualan = useStore(penjualanStore)
  const rekam = useRecorder()
  const [fase, setFase] = useState('diam')
  const [galatProses, setGalatProses] = useState('')
  const [paksa, setPaksa] = useState(bacaPaksa)
  const [sunting, setSunting] = useState(null)
  const [kelola, setKelola] = useState(null)

  useEffect(() => {
    if (!rekam.result) return undefined
    let batal = false
    const teks = rekam.result.text
    setFase('memuat')
    ekstrak(teks)
      .then((hasil) => {
        if (batal) return
        if (hasil.status === 'tidak_ada_transaksi') {
          setFase('tidak_jelas')
          return
        }
        const ringkas = tambahDariEkstraksi(hasil, teks)
        if (ringkas.dibuat === 0 && ringkas.dibatalkan === 0) {
          setFase('tidak_jelas')
          return
        }
        if (ringkas.dibuat === 0) {
          tampilkan({ judul: 'Catatan dibatalkan.', durasi: 5000 })
        }
        setFase('diam')
      })
      .catch(() => {
        if (batal) return
        setGalatProses('Catatan belum bisa dibuat dari suara ini. Coba lagi sebentar.')
        setFase('lainnya')
      })
    return () => {
      batal = true
    }
  }, [rekam.result])

  let keadaan = 'siap'
  if (rekam.status === 'merekam') keadaan = 'mendengarkan'
  else if (rekam.status === 'meminta') keadaan = 'meminta'
  else if (rekam.status === 'mengirim' || fase === 'memuat') keadaan = 'memuat'
  else if (rekam.errorKind === 'izin') keadaan = 'izin'
  else if (rekam.errorKind === 'tidak_jelas' || fase === 'tidak_jelas') keadaan = 'tidak_jelas'
  else if (rekam.errorKind === 'lainnya' || fase === 'lainnya') keadaan = 'lainnya'
  if (paksa) keadaan = paksa

  function mulai() {
    setPaksa(null)
    setFase('diam')
    setGalatProses('')
    rekam.start()
  }

  function batalkan() {
    setPaksa(null)
    rekam.batal()
  }

  function selesai() {
    if (paksa) {
      setPaksa(null)
      return
    }
    rekam.stop()
  }

  const mulaiHari = awalHari()
  const jumlahJelas = antrean.filter(
    (c) => c.dibuat >= mulaiHari && !c.ragu && !butuhPengaturan(c),
  ).length

  function konfirmasiSatu(catatan) {
    if (butuhPengaturan(catatan)) {
      setSunting(catatan)
      return
    }
    const pesan = konfirmasi(catatan.id)
    if (pesan) tampilkan({ judul: pesan, durasi: 5000 })
  }

  function konfirmasiBanyak() {
    const n = konfirmasiSemuaJelas()
    if (n > 0) tampilkan({ judul: `${n} catatan sudah tercatat.`, durasi: 5000 })
  }

  function hapusSatu(catatan) {
    const dihapus = hapus(catatan.id)
    tampilkan({
      nada: 'netral',
      ikon: 'hapus',
      judul: 'Catatan sudah dihapus.',
      aksi: (
        <Tombol
          varian="sekunder"
          onClick={() => {
            pulihkan(dihapus)
            tutup()
          }}
        >
          Batalkan
        </Tombol>
      ),
      durasi: 6000,
    })
  }

  return (
    <div className="beranda" ref={akar}>
      <div className="beranda-atas">
        <PanelMikrofon
          keadaan={keadaan}
          namaWarung={warung.nama}
          analyser={rekam.analyser}
          pesanGalat={galatProses || rekam.error}
          onMulai={mulai}
          onSelesai={selesai}
          onBatal={batalkan}
          onCobaLagi={mulai}
        />
        <DaftarAntrean
          antrean={antrean}
          daftarBarang={daftarBarang}
          jumlahJelas={jumlahJelas}
          onKonfirmasi={konfirmasiSatu}
          onKonfirmasiSemua={konfirmasiBanyak}
          onUbah={setSunting}
          onHapus={hapusSatu}
          onPilihKandidat={pilihKandidat}
          onTambahKeDaftar={(catatan, ids) => setKelola({ catatanId: catatan.id, ids })}
        />
      </div>
      <PenjualanHariIni penjualan={penjualan} />

      <DialogAturBarang
        key={sunting?.id ?? 'tutup'}
        terbuka={sunting !== null}
        onTutup={() => setSunting(null)}
        awal={sunting ?? {}}
        onSimpan={(data) => {
          if (sunting) aturCatatan(sunting.id, data)
          setSunting(null)
        }}
      />
      {kelola ? (
        <DialogKelolaBarang
          barangAda={daftarBarang.map((b) => b.id)}
          awalDicentang={[...daftarBarang.map((b) => b.id), ...kelola.ids]}
          onBatal={() => setKelola(null)}
          onSimpan={(ids) => {
            terapkanKelola(ids)
            cocokkanUlang(kelola.catatanId)
            setKelola(null)
          }}
        />
      ) : null}
    </div>
  )
}
