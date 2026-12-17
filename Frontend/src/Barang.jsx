import { useEffect, useState } from 'react'
import { getBarang, tambahBarang } from './api.js'
import './Panels.css'

const KOSONG = {
  nama: '',
  satuanDasar: 'bungkus',
  hargaJual: '',
  stok: '0',
  isiDus: '',
}
const rupiah = new Intl.NumberFormat('id-ID')

function Barang() {
  const [daftar, setDaftar] = useState([])
  const [form, setForm] = useState(KOSONG)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let batal = false
    getBarang()
      .then((data) => {
        if (!batal) setDaftar(data)
      })
      .catch((err) => {
        if (!batal) setError(err.message)
      })
      .finally(() => {
        if (!batal) setLoading(false)
      })
    return () => {
      batal = true
    }
  }, [])

  const ubah = (kolom) => (e) => setForm({ ...form, [kolom]: e.target.value })

  async function kirim(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const baru = await tambahBarang({
        nama: form.nama,
        satuanDasar: form.satuanDasar,
        hargaJual: Number(form.hargaJual),
        stok: Number(form.stok || 0),
        ...(form.isiDus ? { isiDus: Number(form.isiDus) } : {}),
      })
      setDaftar((lama) =>
        [...lama, baru].sort((a, b) => a.nama.localeCompare(b.nama)),
      )
      setForm(KOSONG)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel">
      <h2>Barang</h2>

      <form className="panel-form" onSubmit={kirim}>
        <label>
          Nama barang
          <input value={form.nama} onChange={ubah('nama')} required />
        </label>
        <label>
          Satuan dasar
          <input value={form.satuanDasar} onChange={ubah('satuanDasar')} required />
        </label>
        <label>
          Harga jual (Rp)
          <input
            type="number"
            min="0"
            value={form.hargaJual}
            onChange={ubah('hargaJual')}
            required
          />
        </label>
        <label>
          Stok awal
          <input type="number" min="0" value={form.stok} onChange={ubah('stok')} />
        </label>
        <label>
          Isi per dus (opsional)
          <input type="number" min="1" value={form.isiDus} onChange={ubah('isiDus')} />
        </label>
        <button type="submit" className="panel-button" disabled={saving}>
          {saving ? 'Menyimpan…' : 'Tambah barang'}
        </button>
      </form>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="panel-muted">Memuat…</p>
      ) : daftar.length === 0 ? (
        <p className="panel-muted">Belum ada barang.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Barang</th>
                <th>Harga</th>
                <th>Stok</th>
                <th>Isi dus</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((b) => (
                <tr key={b.id}>
                  <td>{b.nama}</td>
                  <td>Rp {rupiah.format(b.hargaJual)}</td>
                  <td>
                    {rupiah.format(b.stok)} {b.satuanDasar}
                  </td>
                  <td>{b.konversi.find((k) => k.satuan === 'dus')?.isi ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default Barang
