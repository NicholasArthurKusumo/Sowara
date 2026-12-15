import { formatAngka, formatJam, formatRupiah, formatTanggal } from '../../lib/format.js'

export default function Nota({ tanggal, baris, urutan = 'terlama', ringkasan }) {
  const diurut = [...baris].sort((a, b) =>
    urutan === 'terbaru' ? b.waktu - a.waktu : a.waktu - b.waktu,
  )
  const total = baris.reduce((jumlah, p) => jumlah + p.jumlah * p.hargaSatuan, 0)

  return (
    <article className="nota padat">
      <h3 className="nota-judul">{formatTanggal(tanggal)}</h3>
      <ul className="nota-daftar">
        {diurut.map((p) => (
          <li key={p.id} className="nota-baris">
            <span className="nota-jam angka">{formatJam(p.waktu)}</span>
            <span className="nota-nama">{p.nama}</span>
            <span className="nota-jumlah angka">
              {formatAngka(p.jumlah)} {p.satuan}
            </span>
            <span className="nota-harga angka">{formatRupiah(p.jumlah * p.hargaSatuan)}</span>
          </li>
        ))}
      </ul>
      <p className="nota-total">
        <span>Jumlah</span>
        <strong className="angka">{formatRupiah(total)}</strong>
      </p>
      {ringkasan ? <p className="nota-ringkasan">{ringkasan}</p> : null}
    </article>
  )
}
