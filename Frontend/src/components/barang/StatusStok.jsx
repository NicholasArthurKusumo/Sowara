import { statusStok } from '../../lib/statusStok.js'
import { formatAngka } from '../../lib/format.js'

const LABEL = { 2: 'Stok Aman', 3: 'Stok Menipis', 5: 'Stok Habis' }
const KELAS = { 2: 'aman', 3: 'menipis', 5: 'habis' }

export default function StatusStok({ barang, prediksi }) {
  const { varian, saran } = statusStok({ stok: barang.stok, prediksi })
  const total = `Total stok ${formatAngka(barang.stok)} ${barang.satuan}`
  if (varian === 'netral') {
    return (
      <section className="ss ss-netral" aria-label="Status stok">
        <p className="ss-pesan angka">{total}</p>
      </section>
    )
  }
  const pesan =
    varian === 2
      ? `Persediaan stok ${barang.nama} sudah cukup untuk beberapa hari kedepan`
      : saran > 0
        ? `Disarankan menambah ${barang.nama} sebanyak ${formatAngka(saran)} ${barang.satuan}`
        : `Stok ${barang.nama} habis. Catat barang masuk supaya stoknya terisi lagi.`
  return (
    <section className={`ss ss-${KELAS[varian]}`} aria-label="Status stok">
      <p className="ss-label">{LABEL[varian]}</p>
      <p className="ss-pesan">{pesan}</p>
    </section>
  )
}
