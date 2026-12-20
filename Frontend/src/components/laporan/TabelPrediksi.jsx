import { formatAngka } from '../../lib/format.js'
import { Galat, Kerangka } from './Keadaan.jsx'

export default function TabelPrediksi({ data, galat, onUlang }) {
  let isi
  if (!data) isi = galat ? <Galat pesan={galat} onUlang={onUlang} /> : <Kerangka label="Memuat prediksi" baris={4} />
  else if (data.status === 'belum') isi = <p className="lp-kosong">Prediksi belum tersedia.</p>
  else if (data.status === 'kosong') isi = <p className="lp-kosong">Belum ada barang untuk diprediksi.</p>
  else {
    isi = (
      <div className="lp-gulir" role="region" aria-label="Tabel prediksi stok" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Barang</th>
              <th scope="col">Stok saat ini</th>
              <th scope="col">Prediksi</th>
              <th scope="col">Cukup untuk (hr)</th>
              <th scope="col">Saran jumlah beli</th>
            </tr>
          </thead>
          <tbody>
            {data.baris.map((b) => (
              <tr key={b.id}>
                <th scope="row">
                  {b.nama}
                  {b.dataKurang ? <small>data masih sedikit</small> : null}
                </th>
                <td>{formatAngka(b.stok)}</td>
                <td>{formatAngka(b.prediksi)}</td>
                <td>{b.cukup === null ? '-' : `${formatAngka(b.cukup)} hari`}</td>
                <td>
                  {formatAngka(b.saran)} {b.satuan}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  return (
    <section className="lp-kartu lp-prediksi" aria-labelledby="lp-prediksi-judul">
      <h2 id="lp-prediksi-judul">Prediksi Stok</h2>
      <p>prediksi {data?.horizon ?? 7} hari ke depan</p>
      {isi}
    </section>
  )
}
