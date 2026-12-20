import { useEffect } from 'react'
import Kalender from '../components/laporan/Kalender.jsx'
import { Ekspor, Galat, Kerangka } from '../components/laporan/Keadaan.jsx'
import Pai from '../components/laporan/Pai.jsx'
import Riwayat from '../components/laporan/Riwayat.jsx'
import Total from '../components/laporan/Total.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { uangHari } from '../lib/analisa7.js'
import { daftarBarang, ringkasanHari, transaksiHarian } from '../lib/apiSowara.js'
import { pindah, useKueri } from '../lib/router.jsx'
import { hariIni, tanggalHariBulan, tanggalHarian } from '../lib/tanggal.js'
import { useMuat } from '../lib/useMuat.js'

export default function DetailHarian() {
  const { tanggal, alihkan } = tanggalHarian(useKueri())

  useEffect(() => {
    if (alihkan) pindah(`/analisa/harian?tanggal=${tanggal}`, { ganti: true })
  }, [alihkan, tanggal])

  const hari = useMuat(async (sinyal) => {
    const [jawaban, barang] = await Promise.all([transaksiHarian(tanggal, sinyal), daftarBarang()])
    return { baris: jawaban.data, barang }
  }, tanggal)
  const hitungan = useMuat(async (sinyal) => {
    const r = await ringkasanHari(tanggal, sinyal)
    return { masuk: r.pembelian.terkonfirmasi, terjual: r.penjualan.terkonfirmasi }
  }, tanggal)
  const uang = hari.data ? uangHari(hari.data.baris) : null
  const judul = tanggal === hariIni() ? 'Penjualan barang hari ini' : `Penjualan barang ${tanggalHariBulan(tanggal)}`

  return (
    <div className="lp lp-harian gerak-daftar">
      <header>
        <BackButton onKlik={() => pindah('/analisa')} />
        <h1>Detail Harian</h1>
      </header>

      <Kalender tanggal={tanggal} />

      <div className="lp-pai-bungkus">
        <Pai tanggal={tanggal} data={hitungan.data} galat={hitungan.galat} onUlang={hitungan.ulang} />
        <Ekspor />
      </div>

      <Riwayat data={hari.data} galat={hari.galat} onUlang={hari.ulang} />

      <section className="lp-kartu lp-jumlah" aria-labelledby="lp-jumlah-judul">
        <h2 id="lp-jumlah-judul">{judul}</h2>
        {uang ? (
          <>
            <Total jenis="pembelian" uang={uang} tanggal={tanggal} />
            <Total jenis="penjualan" uang={uang} tanggal={tanggal} />
            <Total jenis="keuntungan" uang={uang} tanggal={tanggal} judul="Keuntungan Bersih" />
            {uang.tanpaHargaBeli ? <small>Harga beli belum diisi untuk sebagian barang</small> : null}
          </>
        ) : hari.galat ? (
          <Galat pesan={hari.galat} onUlang={hari.ulang} />
        ) : (
          <Kerangka label="Memuat total" />
        )}
      </section>
    </div>
  )
}
