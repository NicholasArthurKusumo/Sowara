import Nota from '../penjualan/Nota.jsx'
import TombolEkspor from '../penjualan/TombolEkspor.jsx'
import { penjualanHariIni } from '../../services/penjualan.js'

export default function PenjualanHariIni({ penjualan }) {
  const hariIni = penjualanHariIni(penjualan)

  return (
    <section className="penjualan" aria-labelledby="judul-penjualan">
      <div className="penjualan-kepala">
        <div>
          <h2 id="judul-penjualan">Penjualan Hari Ini</h2>
          <p className="penjualan-catatan">Hanya catatan yang sudah kamu konfirmasi.</p>
        </div>
        <TombolEkspor />
      </div>
      {hariIni.length === 0 ? (
        <p className="penjualan-kosong padat">Belum ada penjualan hari ini.</p>
      ) : (
        <Nota
          tanggal={Date.now()}
          baris={hariIni}
          urutan="terlama"
          ringkasan={`${hariIni.length} catatan sudah dikonfirmasi hari ini.`}
        />
      )}
    </section>
  )
}
