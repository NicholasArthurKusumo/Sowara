import { formatRupiah } from '../../lib/format.js'
import Bergulir from '../ui/Bergulir.jsx'

const IKON = {
  penjualan: ['/assets/detail/total-jual.svg', 'Total Penjualan Barang'],
  pembelian: ['/assets/detail/total-beli.svg', 'Total Pembelian Barang'],
}

export default function Total({ jenis, uang, tanggal, judul }) {
  const [ikon, teks] = IKON[jenis] ?? [null, judul]
  const nilai = uang[jenis]
  return (
    <span className={`lp-total lp-total-${jenis}`}>
      {ikon ? (
        <img src={ikon} alt="" />
      ) : (
        <span className="lp-untung" aria-hidden="true">
          <img src="/assets/analisa/untung-b.svg" alt="" />
          <img src="/assets/analisa/untung-a.svg" alt="" />
        </span>
      )}
      <strong>{teks}</strong>
      <span className="lp-total-nilai">
        {nilai === null ? (
          'Harga beli belum diisi'
        ) : (
          <>
            {nilai < 0 ? '-' : ''}
            <Bergulir nilai={Math.abs(nilai)} kunci={`lp-${jenis}-${tanggal}`} format={formatRupiah} />
          </>
        )}
      </span>
    </span>
  )
}
