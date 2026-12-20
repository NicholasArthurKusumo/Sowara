import Grafik from '../components/laporan/Grafik.jsx'
import { Ekspor, Galat, Kerangka, Petunjuk } from '../components/laporan/Keadaan.jsx'
import Pai from '../components/laporan/Pai.jsx'
import TabelPrediksi from '../components/laporan/TabelPrediksi.jsx'
import Total from '../components/laporan/Total.jsx'
import { getAnalisa7Hari, uangHari } from '../lib/analisa7.js'
import { transaksiHarian } from '../lib/apiSowara.js'
import { ambilPrediksi } from '../lib/prediksi.js'
import { Tautan } from '../lib/router.jsx'
import { hariIni } from '../lib/tanggal.js'
import { useMuat } from '../lib/useMuat.js'

export default function Analisa() {
  const tanggal = hariIni()
  const uang = useMuat(async (sinyal) => uangHari((await transaksiHarian(tanggal, sinyal)).data), tanggal)
  const deret = useMuat((sinyal) => getAnalisa7Hari({ akhir: tanggal, sinyal }), tanggal)
  const prediksi = useMuat((sinyal) => ambilPrediksi(undefined, sinyal))
  const tujuan = `/analisa/harian?tanggal=${tanggal}`

  return (
    <div className="lp lp-analisa gerak-daftar">
      <h1>Analisa</h1>

      {uang.data ? (
        <Tautan ke={tujuan} className="lp-kartu lp-ringkas lp-tautan">
          <Total jenis="penjualan" uang={uang.data} tanggal={tanggal} />
          <Total jenis="pembelian" uang={uang.data} tanggal={tanggal} />
          <Total jenis="keuntungan" uang={uang.data} tanggal={tanggal} judul="Total Keuntungan" />
          <span className="lp-ringkas-judul">
            <strong>Penjualan barang hari ini</strong>
            <Petunjuk />
          </span>
          {uang.data.tanpaHargaBeli ? <small>Harga beli belum diisi untuk sebagian barang</small> : null}
        </Tautan>
      ) : (
        <section className="lp-kartu lp-ringkas" aria-label="Penjualan barang hari ini">
          {uang.galat ? <Galat pesan={uang.galat} onUlang={uang.ulang} /> : <Kerangka label="Memuat ringkasan" />}
        </section>
      )}

      <Grafik data={deret.data} galat={deret.galat} onUlang={deret.ulang} />

      <div className="lp-pai-bungkus">
        <Pai tanggal={tanggal} data={deret.data?.at(-1)} galat={deret.galat} onUlang={deret.ulang} ke={tujuan} />
        <Ekspor />
      </div>

      <TabelPrediksi data={prediksi.data} galat={prediksi.galat} onUlang={prediksi.ulang} />
    </div>
  )
}
