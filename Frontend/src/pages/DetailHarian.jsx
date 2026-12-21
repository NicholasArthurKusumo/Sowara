import { useEffect } from 'react'
import Ekspor from '../components/laporan/Ekspor.jsx'
import Kalender from '../components/laporan/Kalender.jsx'
import Pai from '../components/laporan/Pai.jsx'
import Riwayat from '../components/laporan/Riwayat.jsx'
import { Jumlah } from '../components/laporan/Total.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { uangLaporan } from '../lib/laporan.js'
import { daftarBarang, ringkasanHari, transaksiHarian } from '../lib/apiSowara.js'
import { useTerawal } from '../lib/jendelaData.js'
import { pindah, useKueri } from '../lib/router.jsx'
import { hariIni, tanggalHariBulan, tanggalHarian } from '../lib/tanggal.js'
import { useMuat } from '../lib/useMuat.js'

export default function DetailHarian() {
  const terawal = useTerawal()
  const { tanggal, alihkan } = tanggalHarian(useKueri(), undefined, terawal)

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
  const hariIniSaja = hari.data ? [{ tanggal, baris: hari.data.baris }] : null
  const ekspor = hari.data && hitungan.data ? { ...hitungan.data, hari: hariIniSaja, barang: hari.data.barang, jumlahBaris: hari.data.baris.length } : undefined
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
        <Ekspor key={tanggal} jenis="harian" judul="Detail Harian" periode={tanggalHariBulan(tanggal)} data={ekspor} galat={hari.galat ?? hitungan.galat} />
      </div>

      <Riwayat data={hari.data} galat={hari.galat} onUlang={hari.ulang} />

      <Jumlah judul={judul} uang={hariIniSaja ? uangLaporan(hariIniSaja) : null} kunci={tanggal} galat={hari.galat} onUlang={hari.ulang} />
    </div>
  )
}
