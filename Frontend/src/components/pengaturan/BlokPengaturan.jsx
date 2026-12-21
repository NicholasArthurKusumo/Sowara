import { useId } from 'react'
import Ikon from '../ui/Ikon.jsx'

export function TombolPil({ ikon, pink = false, className = '', children, ...sisa }) {
  return (
    <button type="button" className={`pil ${pink ? 'pil-pink' : ''} ${className}`.trim()} {...sisa}>
      <Ikon nama={ikon} ukuran={32} className="pil-ikon" />
      <span className="pil-teks">{children}</span>
    </button>
  )
}

export function Blok({ judul, keterangan, catatan, children }) {
  const id = useId()
  return (
    <section className="pengaturan-blok" aria-labelledby={id}>
      <h2 id={id}>{judul}</h2>
      <p>{keterangan}</p>
      {catatan ? <p className="pengaturan-catatan">{catatan}</p> : null}
      {children}
    </section>
  )
}

export function BlokHapus({ onBuka }) {
  return (
    <Blok judul="Hapus Data Warung" keterangan="Semua transaksi warungmu akan kami hapus. Barang dan akunmu tetap ada.">
      <TombolPil ikon="tempat-sampah" onClick={(e) => onBuka('hapus', e)}>
        Hapus Data Warung
      </TombolPil>
    </Blok>
  )
}

export function BlokKeluar({ onBuka }) {
  return (
    <Blok judul="Keluar Dari Akun" keterangan="Keluar Dari Akun, tapi data kamu akan kami simpan">
      <TombolPil ikon="pintu-keluar" onClick={(e) => onBuka('keluar', e)}>
        Keluar dari akun
      </TombolPil>
    </Blok>
  )
}
