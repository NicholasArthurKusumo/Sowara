import Ikon from './ui/Ikon.jsx'
import Pita from './ui/Pita.jsx'
import { Tautan, pindah, useRute } from '../lib/router.jsx'
import { keluar } from '../services/auth.js'
import { useNotifikasi } from '../store/notifikasi.js'

const MENU = [
  { ke: '/beranda', ikon: 'mikrofon', penuh: 'Beranda', pendek: 'Beranda' },
  { ke: '/barang', ikon: 'menu-barang', penuh: 'Daftar Barang', pendek: 'Barang' },
  { ke: '/analisa', ikon: 'menu-analisa', penuh: 'Analisa Penjualan', pendek: 'Analisa' },
  { ke: '/pengaturan', ikon: 'menu-atur', penuh: 'Pengaturan', pendek: 'Atur' },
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

function latar(rute) {
  if (rute.startsWith('/pengaturan')) return 'krem'
  const kisi = rute === '/beranda' || rute === '/detail-harian' || rute.startsWith('/analisa') || rute.startsWith('/transaksi/') || rute === '/barang' || rute === '/barang/pilih'
  return kisi ? 'kisi' : undefined
}

export default function AppShell({ children }) {
  const rute = useRute()

  return (
    <>
      <nav className="bilah" aria-label="Menu utama">
        <Tautan ke="/beranda" className="bilah-tanda" aria-label="Sowara">
          <img className="bilah-logo" src="/assets/sowara-logo-light-bold.svg" alt="" />
          <span className="bilah-nama" aria-hidden="true">
            SOWARA
          </span>
        </Tautan>
        <ul className="bilah-menu">
          {MENU.map((item) => {
            const aktif =
              rute === item.ke ||
              rute.startsWith(`${item.ke}/`) ||
              (item.ke === '/beranda' && rute.startsWith('/transaksi/'))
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
          <Ikon nama="pintu-keluar" />
          <span>Keluar dari akun</span>
        </button>
      </nav>
      <main className="isi-aplikasi" data-latar={latar(rute)}>{children}</main>
      <Notifikasi />
    </>
  )
}
