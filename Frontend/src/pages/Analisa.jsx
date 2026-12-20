import Ekspor from '../components/laporan/Ekspor.jsx'
import Grafik from '../components/laporan/Grafik.jsx'
import { Galat, Kerangka, Petunjuk } from '../components/laporan/Keadaan.jsx'
import Pai from '../components/laporan/Pai.jsx'
import TabelPrediksi from '../components/laporan/TabelPrediksi.jsx'
import Total from '../components/laporan/Total.jsx'
import { uangLaporan } from '../lib/laporan.js'
import { getMinggu } from '../lib/minggu.js'
import { ambilPrediksi } from '../lib/prediksi.js'
import { Tautan } from '../lib/router.jsx'
import { hariIni, jendela7, rentang } from '../lib/tanggal.js'
import { useMuat } from '../lib/useMuat.js'

export default function Analisa() {
  const tanggal = hariIni()
  const minggu = useMuat((sinyal) => getMinggu({ akhir: tanggal, sinyal }), tanggal)
  const uang = minggu.data ? uangLaporan([minggu.data.hari.at(-1)]) : null
  const deret = minggu.data?.deret
  const prediksi = useMuat((sinyal) => ambilPrediksi(undefined, sinyal))
  const tujuan = `/analisa/harian?tanggal=${tanggal}`

  return (
    <div className="lp lp-analisa gerak-daftar">
      <h1>Analisa</h1>

      {uang ? (
        <Tautan ke={tujuan} className="lp-kartu lp-ringkas lp-tautan">
          <Total jenis="penjualan" uang={uang} tanggal={tanggal} />
          <Total jenis="pembelian" uang={uang} tanggal={tanggal} />
          <Total jenis="keuntungan" uang={uang} tanggal={tanggal} judul="Total Keuntungan" />
          <span className="lp-ringkas-judul">
            <strong>Penjualan barang hari ini</strong>
            <Petunjuk />
          </span>
          {uang.tanpaHargaBeli ? <small>Harga beli belum diisi untuk sebagian barang</small> : null}
        </Tautan>
      ) : (
        <section className="lp-kartu lp-ringkas" aria-label="Penjualan barang hari ini">
          {minggu.galat ? <Galat pesan={minggu.galat} onUlang={minggu.ulang} /> : <Kerangka label="Memuat ringkasan" />}
        </section>
      )}

      <Grafik data={deret} galat={minggu.galat} onUlang={minggu.ulang} />

      <div className="lp-pai-bungkus">
        <Pai tanggal={tanggal} data={deret?.at(-1)} galat={minggu.galat} onUlang={minggu.ulang} ke={tujuan} />
        <Ekspor jenis="analisa" judul="Analisa 7 Hari" periode={rentang(jendela7(tanggal)[0], tanggal)} data={minggu.data} galat={minggu.galat} />
      </div>

      <TabelPrediksi data={prediksi.data} galat={prediksi.galat} onUlang={prediksi.ulang} />
    </div>
  )
}
