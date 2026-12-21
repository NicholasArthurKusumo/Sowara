import { GalatForm, PesanKosong } from '../ui/Status.jsx'
import { pesanKeadaan } from '../../lib/keadaanBarang.js'

const AKSI = {
  kosong: 'Tambah barang',
  'tak-ditemukan': 'Hapus pencarian',
  'kategori-kosong': 'Tampilkan semua kategori',
}

export function KerangkaGrid({ jumlah = 9 }) {
  return (
    <ul className="bf-grid" aria-busy="true" aria-label="Memuat daftar barang">
      {Array.from({ length: jumlah }, (_, i) => (
        <li key={i} className="kerangka kb-kerangka" aria-hidden="true" />
      ))}
    </ul>
  )
}

export default function KeadaanGrid({ keadaan, galat, onUlang, onTambah, onBersih, onSemuaKategori, children }) {
  if (keadaan === 'muat') return <KerangkaGrid />
  if (keadaan === 'galat') {
    return <GalatForm pesan={`${galat} Cek koneksi internet, lalu tekan Coba lagi untuk memuat daftar barang.`} onUlang={onUlang} />
  }
  if (keadaan === 'isi') return children
  const klik = keadaan === 'kosong' ? onTambah : keadaan === 'kategori-kosong' ? onSemuaKategori : onBersih
  return <PesanKosong kelas="bf-kosong" pesan={pesanKeadaan(keadaan)} label={klik ? AKSI[keadaan] : undefined} onKlik={klik} />
}
