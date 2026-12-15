import Ikon from './ui/Ikon.jsx'
import Pita from './ui/Pita.jsx'
import { Tautan, pindah, useRute } from '../lib/router.jsx'
import { keluar } from '../services/auth.js'
import { useNotifikasi } from '../store/notifikasi.js'

const MENU = [
  { ke: '/beranda', ikon: 'mikrofon', penuh: 'Catat transaksi', pendek: 'Catat' },
  { ke: '/barang', ikon: 'barang', penuh: 'Daftar barang', pendek: 'Barang' },
  { ke: '/analisa', ikon: 'analisa', penuh: 'Analisa penjualan', pendek: 'Analisa' },
  { ke: '/pengaturan', ikon: 'atur', penuh: 'Pengaturan', pendek: 'Atur' },
]

function Notifikasi() {
  const notif = useNotifikasi()
  if (!notif) return null
  return (
    <div className="notif" key={notif.id}>
      <Pita nada={notif.nada} ikon={notif.ikon} judul={notif.judul} aksi={notif.aksi}>
        {notif.isi}
      </Pita>
    </div>
  )
}

export default function AppShell({ children }) {
  const rute = useRute()

  return (
    <>
      <svg className="sr-saja" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="refraksi" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="1" seed="4" result="peta" />
          <feDisplacementMap in="SourceGraphic" in2="peta" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <nav className="bilah kaca" aria-label="Menu utama">
        <Tautan ke="/beranda" className="bilah-tanda" aria-label="Sowara">
          S
        </Tautan>
        <ul className="bilah-menu">
          {MENU.map((item) => {
            const aktif = rute === item.ke
            return (
              <li key={item.ke}>
                <Tautan
                  ke={item.ke}
                  className="menu"
                  aria-label={item.penuh}
                  aria-current={aktif ? 'page' : undefined}
                >
                  <Ikon nama={item.ikon} />
                  <span className="menu-penuh" aria-hidden="true">
                    {item.penuh}
                  </span>
                  <span className="menu-pendek" aria-hidden="true">
                    {item.pendek}
                  </span>
                </Tautan>
              </li>
            )
          })}
        </ul>
        <button
          type="button"
          className="menu menu-keluar"
          onClick={() => {
            keluar()
            pindah('/masuk')
          }}
        >
          <Ikon nama="keluar" />
          <span>Keluar</span>
        </button>
      </nav>
      <main className="isi-aplikasi">{children}</main>
      <Notifikasi />
    </>
  )
}
