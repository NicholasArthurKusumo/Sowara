import { useEffect } from 'react'
import AppShell from './components/AppShell.jsx'
import Kosong from './pages/Kosong.jsx'
import Landing from './pages/Landing.jsx'
import Masuk from './pages/Masuk.jsx'
import Daftar from './pages/Daftar.jsx'
import OnboardingWarung from './pages/OnboardingWarung.jsx'
import OnboardingBarang from './pages/OnboardingBarang.jsx'
import Beranda from './pages/Beranda.jsx'
import Barang from './pages/Barang.jsx'
import Analisa from './pages/Analisa.jsx'
import Pengaturan from './pages/Pengaturan.jsx'
import { pindah, useRute } from './lib/router.jsx'
import { useHead } from './lib/head.js'
import { sesiStore, warungStore } from './store/index.js'
import { useStore } from './store/buatStore.js'

const RUTE = {
  '/': { akses: 'publik', hero: true, judul: 'Sowara: catat stok dan penjualan lewat suara', deskripsi: 'Sowara membantu pemilik warung mencatat stok dan penjualan cukup dengan bicara.', tampil: () => <Landing /> },
  '/coba': { akses: 'publik', hero: true, judul: 'Coba Sowara', deskripsi: 'Coba Sowara untuk mencatat stok dan penjualan warung lewat suara.', tampil: () => <Landing /> },
  '/masuk': { akses: 'tamu', hero: true, judul: 'Masuk ke Sowara', deskripsi: 'Masuk ke akun Sowara untuk mencatat stok dan penjualan warungmu.', tampil: () => <Masuk /> },
  '/daftar': { akses: 'tamu', hero: true, judul: 'Daftar di Sowara', deskripsi: 'Buat akun Sowara untuk mencatat stok dan penjualan warungmu lewat suara.', tampil: () => <Daftar /> },
  '/onboarding/warung': { akses: 'masuk', hero: true, judul: 'Data warung | Sowara', deskripsi: 'Isi nama dan lokasi warungmu.', tampil: () => <OnboardingWarung /> },
  '/onboarding/barang': { akses: 'masuk', hero: true, judul: 'Barang warung | Sowara', deskripsi: 'Pilih barang yang dijual di warungmu.', tampil: () => <OnboardingBarang /> },
  '/beranda': { akses: 'app', judul: 'Catat transaksi | Sowara', deskripsi: 'Rekam suara, konfirmasi catatan, dan lihat penjualan hari ini.', tampil: () => <Beranda /> },
  '/barang': { akses: 'app', judul: 'Daftar barang | Sowara', deskripsi: 'Daftar barang di warungmu.', tampil: () => <Barang /> },
  '/analisa': { akses: 'app', judul: 'Analisa penjualan | Sowara', deskripsi: 'Analisa penjualan warungmu.', tampil: () => <Analisa /> },
  '/pengaturan': { akses: 'app', judul: 'Pengaturan | Sowara', deskripsi: 'Pengaturan akun dan warung.', tampil: () => <Pengaturan /> },
}

const TAK_ADA = { akses: 'publik', hero: true, judul: 'Halaman tidak ditemukan | Sowara', deskripsi: 'Halaman yang kamu cari tidak ada.', tampil: () => <Kosong judul="Halaman tidak ditemukan" /> }

function tentukanTujuan(rute, definisi, sesi, warung) {
  if (!definisi) return null
  if (definisi.akses === 'tamu' && sesi) return warung.onboardingSelesai ? '/beranda' : '/onboarding/warung'
  if (definisi.akses !== 'publik' && definisi.akses !== 'tamu' && !sesi) return '/masuk'
  if (definisi.akses === 'app' && !warung.onboardingSelesai) return '/onboarding/warung'
  if (rute.startsWith('/onboarding') && warung.onboardingSelesai) return '/beranda'
  return null
}

export default function App() {
  const rute = useRute()
  const sesi = useStore(sesiStore)
  const warung = useStore(warungStore)
  const definisi = RUTE[rute]
  const tujuan = tentukanTujuan(rute, definisi, sesi, warung)
  const aktif = tujuan || !definisi ? null : definisi

  useHead({
    judul: (aktif ?? TAK_ADA).judul,
    deskripsi: (aktif ?? TAK_ADA).deskripsi,
    noindex: (aktif ?? TAK_ADA).akses !== 'publik',
  })

  useEffect(() => {
    if (tujuan) pindah(tujuan, { ganti: true })
  }, [tujuan])

  if (tujuan) return null
  const halaman = definisi ?? TAK_ADA

  return (
    <>
      <div className="latar" data-hero={halaman.hero ? '' : undefined} aria-hidden="true">
        <picture>
          <source media="(min-width: 768px)" srcSet="/assets/hero-warung-desktop.png" />
          <img src="/assets/hero-warung-mobile.png" alt="" fetchPriority="high" />
        </picture>
      </div>
      {halaman.akses === 'app' ? <AppShell>{halaman.tampil()}</AppShell> : halaman.tampil()}
    </>
  )
}
