import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './styles/tokens.css'
import './styles/base.css'
import './styles/ui.css'
import './styles/shell.css'
import './styles/beranda.css'
import './styles/catat.css'
import './styles/detail.css'
import './styles/pilih.css'
import './styles/laporan.css'
import './styles/penjualan.css'
import './styles/halaman.css'
import './styles/barang.css'
import './styles/analisa.css'
import './styles/landing.css'
import './styles/akun.css'
import './styles/auth.css'
import './styles/coba.css'
import './styles/onboarding.css'
import './styles/status.css'
import './styles/kembali.css'
import './styles/goresan.css'
import './styles/pengaturan.css'
import './styles/gerak.css'
import App from './App.jsx'
import { terapkanRingan } from './lib/ringan.js'
import { terapkanGerak } from './lib/gerak.js'
import { migrasiData } from './store/migrasi.js'
import { keluar } from './services/auth.js'
import { bersihkanBilaAktif } from './services/pengaturan.js'
import { pengaturanStore } from './store/index.js'

terapkanRingan()
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', terapkanGerak)
pengaturanStore.langganan(terapkanRingan)
migrasiData()
bersihkanBilaAktif()

async function mulai() {
  const params = new URLSearchParams(window.location.search)
  const state = params.get('state')
  if (import.meta.env.DEV && state) {
    const { terapkanState } = await import('./store/dataContoh.js')
    await terapkanState(state)
  } else if (params.get('contoh') === '1') {
    const { muatContoh } = await import('./store/dataContoh.js')
    await muatContoh()
  }
  if (window.location.pathname === '/coba' && params.has('keluar')) {
    keluar()
    for (const kunci of ['keluar', 'contoh', 'state']) params.delete(kunci)
    const query = params.toString()
    window.history.replaceState(null, '', query ? `/coba?${query}` : '/coba')
  }
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

mulai()
