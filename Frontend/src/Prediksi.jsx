import { useEffect, useState } from 'react'
import { getPrediksi } from './api.js'
import './Panels.css'

const angka = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

function Prediksi() {
  const [sumber, setSumber] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let batal = false
    getPrediksi(sumber || undefined)
      .then((hasil) => {
        if (batal) return
        setData(hasil)
        setError('')
      })
      .catch((err) => {
        if (!batal) setError(err.message)
      })
    return () => {
      batal = true
    }
  }, [sumber])

  return (
    <section className="panel">
      <h2>Prediksi dan saran stok</h2>
      <p className="panel-muted">
        Perkiraan penjualan {data?.horizonHari ?? 7} hari ke depan, dari rata-rata hari
        yang sama pada 4 minggu terakhir.
      </p>

      <label className="panel-select">
        Data yang dipakai
        <select value={sumber} onChange={(e) => setSumber(e.target.value)}>
          <option value="">Semua (termasuk simulasi)</option>
          <option value="app">Hanya transaksi asli</option>
          <option value="simulasi">Hanya simulasi</option>
        </select>
      </label>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      {data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Barang</th>
                <th>Stok</th>
                <th>Rata-rata/hari</th>
                <th>Butuh {data.horizonHari} hari</th>
                <th>Saran beli</th>
                <th>Stok cukup untuk</th>
              </tr>
            </thead>
            <tbody>
              {data.barang.map((b) => (
                <tr key={b.barangId}>
                  <td>
                    {b.nama}
                    {b.dataKurang && <span className="tag">data kurang</span>}
                  </td>
                  <td>
                    {angka.format(b.stok)} {b.satuan}
                  </td>
                  <td>{angka.format(b.rataHarian)}</td>
                  <td>{angka.format(b.kebutuhan)}</td>
                  <td className={b.saranBeli > 0 ? 'beli' : ''}>
                    {b.saranBeli > 0 ? `${angka.format(b.saranBeli)} ${b.satuan}` : 'cukup'}
                  </td>
                  <td>
                    {b.hariTersisa === null ? '-' : `${angka.format(b.hariTersisa)} hari`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default Prediksi
