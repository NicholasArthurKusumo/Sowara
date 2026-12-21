import { useEffect } from 'react'
import Ekspor from '../components/laporan/Ekspor.jsx'
import Kalender from '../components/laporan/Kalender.jsx'
import Pai from '../components/laporan/Pai.jsx'
import Riwayat from '../components/laporan/Riwayat.jsx'
import { Jumlah } from '../components/laporan/Total.jsx'
import BackButton from '../components/ui/BackButton.jsx'
import { uangLaporan } from '../lib/laporan.js'
import { getMinggu } from '../lib/minggu.js'
import { useTerawal } from '../lib/jendelaData.js'
import { pindah, useKueri } from '../lib/router.jsx'
import { akhirMinggu, jendela7, rentang } from '../lib/tanggal.js'
import { useMuat } from '../lib/useMuat.js'

export default function DetailMingguan() {
  const terawal = useTerawal()
  const { tanggal: akhir, alihkan } = akhirMinggu(useKueri(), undefined, terawal)

  useEffect(() => {
    if (alihkan) pindah(`/analisa/minggu?akhir=${akhir}`, { ganti: true })
  }, [alihkan, akhir])

  const jendela = jendela7(akhir)
  const periode = rentang(jendela[0], akhir)
  const minggu = useMuat((sinyal) => getMinggu({ akhir, sinyal }), akhir)
  const data = minggu.data

  return (
    <div className="lp lp-harian gerak-daftar">
      <header>
        <BackButton onKlik={() => pindah('/analisa')} />
        <h1>Detail Mingguan</h1>
      </header>

      <Kalender tanggal={akhir} terpilih={jendela} />

      <div className="lp-pai-bungkus">
        <Pai tanggal={akhir} judul={periode} konteks="minggu" data={data} galat={minggu.galat} onUlang={minggu.ulang} />
        <Ekspor key={akhir} jenis="mingguan" judul="Detail Mingguan" periode={periode} data={data} galat={minggu.galat} />
      </div>

      <Riwayat data={data} konteks="minggu" galat={minggu.galat} onUlang={minggu.ulang} />

      <Jumlah
        judul="Penjualan barang minggu ini"
        uang={data ? uangLaporan(data.hari) : null}
        kunci={`minggu-${akhir}`}
        galat={minggu.galat}
        onUlang={minggu.ulang}
      />
    </div>
  )
}
