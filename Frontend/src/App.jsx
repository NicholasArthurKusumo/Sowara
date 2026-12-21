import { Suspense, lazy, useEffect } from 'react'
import AppShell from './components/AppShell.jsx'
import { Bingkai } from './components/akun/Auth.jsx'
import { JalurStatus } from './components/ui/Status.jsx'
import Kosong from './pages/Kosong.jsx'
import Landing from './pages/Landing.jsx'
import { pindah, useRute } from './lib/router.jsx'
import { useHead } from './lib/head.js'
import { langkahOnboarding } from './services/auth.js'
import { sesiStore, warungStore } from './store/index.js'
import { useStore } from './store/buatStore.js'
import PagarHalaman from './lib/PagarHalaman.js'

const Coba = lazy(() => import('./pages/Coba.jsx'))
const Masuk = lazy(() => import('./pages/Masuk.jsx'))
const Daftar = lazy(() => import('./pages/Daftar.jsx'))
const OnboardingWarung = lazy(() => import('./pages/OnboardingWarung.jsx'))
const OnboardingBarang = lazy(() => import('./pages/OnboardingBarang.jsx'))
const Beranda = lazy(() => import('./pages/Beranda.jsx'))
const Barang = lazy(() => import('./pages/Barang.jsx'))
const PilihBarang = lazy(() => import('./pages/PilihBarang.jsx'))
const TambahBarang = lazy(() => import('./pages/TambahBarang.jsx'))
const DetailBarang = lazy(() => import('./pages/DetailBarang.jsx'))
const Analisa = lazy(() => import('./pages/Analisa.jsx'))
const DetailHarian = lazy(() => import('./pages/DetailHarian.jsx'))
const DetailMingguan = lazy(() => import('./pages/DetailMingguan.jsx'))
const Pengaturan = lazy(() => import('./pages/Pengaturan.jsx'))
const DataWarung = lazy(() => import('./pages/DataWarung.jsx'))
const Sementara = lazy(() => import('./pages/Sementara.jsx'))
const DetailTransaksi = lazy(() => import('./pages/DetailTransaksi.jsx'))

const RUTE = {
  '/': { akses: 'publik', hero: true, landing: true, judul: 'Sowara, catat stok warung dengan suara', deskripsi: 'Sebut barang yang terjual atau masuk, Sowara yang menuliskannya.', tampil: () => <Landing /> },
  '/coba': { akses: 'tamu', polos: true, judul: 'Coba Sowara', deskripsi: 'Coba Sowara untuk mencatat stok dan penjualan warung lewat suara.', tampil: () => <Coba /> },
  '/masuk': { akses: 'tamu', polos: true, judul: 'Masuk ke Sowara', deskripsi: 'Masuk ke akun Sowara untuk mencatat stok dan penjualan warungmu.', tampil: () => <Masuk /> },
  '/daftar': { akses: 'tamu', polos: true, tahap: 1, judul: 'Daftar di Sowara', deskripsi: 'Buat akun Sowara untuk mencatat stok dan penjualan warungmu lewat suara.', tampil: () => <Daftar /> },
  '/onboarding/warung': { akses: 'masuk', polos: true, tahap: 2, judul: 'Data warung | Sowara', deskripsi: 'Isi nama dan lokasi warungmu.', tampil: () => <OnboardingWarung /> },
  '/onboarding/barang': { akses: 'masuk', polos: true, judul: 'Barang warung | Sowara', deskripsi: 'Pilih barang yang dijual di warungmu.', tampil: () => <OnboardingBarang /> },
  '/beranda': { akses: 'app', judul: 'Beranda | Sowara', deskripsi: 'Rekam suara, konfirmasi catatan, dan lihat transaksi hari ini.', tanpaLatar: true, tampil: () => <Beranda /> },
  '/detail-harian': { akses: 'app', judul: 'Detail harian | Sowara', deskripsi: 'Transaksi hari ini.', tanpaLatar: true, tampil: () => <Sementara judul="Detail Harian" /> },
  '/barang': { akses: 'app', judul: 'Daftar barang | Sowara', deskripsi: 'Daftar barang di warungmu.', tampil: () => <Barang /> },
  '/barang/pilih': { akses: 'app', judul: 'Pilih barang | Sowara', deskripsi: 'Pilih barang untuk dihapus dari daftar.', tampil: () => <PilihBarang /> },
  '/barang/tambah': { akses: 'app', judul: 'Tambah barang | Sowara', deskripsi: 'Tambah barang baru ke daftar warungmu.', polos: true, transisi: true, tampil: () => <TambahBarang /> },
  '/analisa': { akses: 'app', judul: 'Analisa penjualan | Sowara', deskripsi: 'Analisa penjualan warungmu.', tanpaLatar: true, tampil: () => <Analisa /> },
  '/analisa/harian': { akses: 'app', judul: 'Detail harian | Sowara', deskripsi: 'Transaksi pada satu tanggal.', tanpaLatar: true, tampil: () => <DetailHarian /> },
  '/analisa/minggu': { akses: 'app', judul: 'Detail mingguan | Sowara', deskripsi: 'Transaksi dalam satu minggu.', tanpaLatar: true, tampil: () => <DetailMingguan /> },
  '/pengaturan': { akses: 'app', judul: 'Pengaturan | Sowara', deskripsi: 'Pengaturan akun dan warung.', tanpaLatar: true, tampil: () => <Pengaturan /> },
  '/pengaturan/warung': { akses: 'app', judul: 'Data warung | Sowara', deskripsi: 'Ubah nama dan alamat warungmu.', tanpaLatar: true, tampil: () => <DataWarung /> },
}

const RUTE_BARANG = { akses: 'app', polos: true, transisi: true, judul: 'Detail barang | Sowara', deskripsi: 'Rincian stok, merek, dan riwayat satu barang.', tampil: (rute) => <DetailBarang id={Number(rute.slice('/barang/'.length))} /> }

const RUTE_TRANSAKSI = { akses: 'app', judul: 'Detail transaksi | Sowara', deskripsi: 'Rincian satu transaksi.', tanpaLatar: true, tampil: (rute) => <DetailTransaksi kunci={decodeURIComponent(rute.slice('/transaksi/'.length))} /> }

const TAK_ADA = { akses: 'publik', hero: true, judul: 'Halaman tidak ditemukan | Sowara', deskripsi: 'Halaman yang kamu cari tidak ada.', tampil: () => <Kosong judul="Halaman tidak ditemukan" /> }

function tentukanTujuan(rute, definisi, sesi, warung) {
  if (!definisi) return null
  if (definisi.akses === 'tamu' && sesi) return warung.onboardingSelesai ? '/beranda' : langkahOnboarding(warung)
  if (definisi.akses !== 'publik' && definisi.akses !== 'tamu' && !sesi) return '/masuk'
  if (definisi.akses === 'app' && !warung.onboardingSelesai) return langkahOnboarding(warung)
  if (rute.startsWith('/onboarding') && warung.onboardingSelesai) return '/beranda'
  return null
}

export default function App() {
  const rute = useRute()
  const sesi = useStore(sesiStore)
  const warung = useStore(warungStore)
  const definisi = RUTE[rute] ?? (rute.startsWith('/transaksi/') ? RUTE_TRANSAKSI : /^\/barang\/\d+$/.test(rute) ? RUTE_BARANG : undefined)
  const tujuan = tentukanTujuan(rute, definisi, sesi, warung)
  const aktif = tujuan || !definisi ? null : definisi

  useHead({
    judul: (aktif ?? TAK_ADA).judul,
    deskripsi: (aktif ?? TAK_ADA).deskripsi,
    noindex: ['masuk', 'app'].includes((aktif ?? TAK_ADA).akses),
  })

  useEffect(() => {
    if (tujuan) pindah(tujuan, { ganti: true })
  }, [tujuan])

  const sekeluarga = tujuan && definisi?.tahap && RUTE[tujuan]?.tahap ? RUTE[tujuan] : null
  if (tujuan && !sekeluarga) return null
  const halaman = sekeluarga ?? definisi ?? TAK_ADA
  const isi =
    halaman.akses === 'app' && !halaman.polos ? (
      <AppShell>
        <PagarHalaman key={rute}>
          <Suspense fallback={null}>
            <div className="halaman-transisi">{halaman.tampil(rute)}</div>
          </Suspense>
        </PagarHalaman>
      </AppShell>
    ) : (
      <PagarHalaman key={rute}>
        <Suspense fallback={null}>{halaman.transisi ? <div className="halaman-transisi">{halaman.tampil(rute)}</div> : halaman.tampil(rute)}</Suspense>
      </PagarHalaman>
    )

  return (
    <>
      <JalurStatus />
      {halaman.landing || halaman.polos || halaman.tanpaLatar ? null : (
        <div className="latar" data-hero={halaman.hero ? '' : undefined} data-akun={halaman.akun ? '' : undefined} aria-hidden="true">
          <picture>
            <source media="(min-width: 768px)" srcSet="/assets/hero-warung-desktop.webp" />
            <img src="/assets/hero-warung-mobile.webp" alt="" fetchPriority="high" />
          </picture>
        </div>
      )}
      {halaman.tahap ? (
        <Bingkai varian="daftar" foto="/assets/akun/warung-daftar.webp" tahap={halaman.tahap}>
          {isi}
        </Bingkai>
      ) : (
        isi
      )}
    </>
  )
}
