import { createPortal } from 'react-dom'
import { formatAngka, formatRupiah } from '../../lib/format.js'
import { KOLOM, barisLaporan, uangLaporan } from '../../lib/laporan.js'

const rupiah = (nilai) => (nilai === null ? '-' : `${nilai < 0 ? '-' : ''}${formatRupiah(Math.abs(nilai))}`)

export default function LaporanCetak({ judul, periode, data }) {
  const uang = uangLaporan(data.hari)
  return createPortal(
    <div className="lp-cetak">
      <h1>{judul}</h1>
      <p>{periode}</p>
      <dl>
        <dt>Total pembelian</dt>
        <dd>{rupiah(uang.pembelian)}</dd>
        <dt>Total penjualan</dt>
        <dd>{rupiah(uang.penjualan)}</dd>
        <dt>Keuntungan</dt>
        <dd>{rupiah(uang.keuntungan)}</dd>
        <dt>Barang masuk</dt>
        <dd>{data.masuk} transaksi</dd>
        <dt>Barang keluar</dt>
        <dd>{data.terjual} transaksi</dd>
      </dl>
      {uang.tanpaHargaBeli ? <p>Harga beli belum diisi untuk sebagian barang.</p> : null}
      <h2>Riwayat transaksi</h2>
      <table>
        <thead>
          <tr>
            {KOLOM.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {barisLaporan(data.hari, data.barang).map((b) => (
            <tr key={b.id}>
              <td>{b.tanggal}</td>
              <td>{b.jam}</td>
              <td>{b.barang}</td>
              <td>{b.jenis}</td>
              <td>{formatAngka(b.jumlah)}</td>
              <td>{b.satuan}</td>
              <td>{rupiah(b.harga)}</td>
              <td>{rupiah(b.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  )
}
