import { useState } from 'react'
import { namaBerkas, susunSel } from '../../lib/laporan.js'
import { unduhBlob } from '../../services/ekspor.js'
import LaporanCetak from './LaporanCetak.jsx'

const LEBAR = [12, 12, 28, 10, 10, 10, 14, 14]

async function unduhExcel(sel, nama) {
  const { default: tulis } = await import('write-excel-file/browser')
  const blob = await tulis(sel, { columns: LEBAR.map((width) => ({ width })) }).toBlob()
  unduhBlob(blob, `${nama}.xlsx`)
}

function cetak(nama) {
  const judulLama = document.title
  document.title = nama
  addEventListener('afterprint', () => (document.title = judulLama), { once: true })
  window.print()
}

export default function Ekspor({ jenis, judul, periode, data, galat }) {
  const [pesan, setPesan] = useState(null)
  const [sibuk, setSibuk] = useState(false)

  let alasan = null
  if (!data) alasan = galat ? 'Data gagal dimuat, belum bisa diekspor.' : 'Menyiapkan data...'
  else if (!data.jumlahBaris) alasan = 'Belum ada transaksi untuk diekspor'
  else if (sibuk) alasan = 'Sedang membuat berkas...'

  async function ekspor(bentuk) {
    if (alasan) return
    setSibuk(true)
    setPesan(null)
    try {
      const nama = namaBerkas(jenis, data.hari)
      if (bentuk === 'excel') {
        await unduhExcel(susunSel(data.hari, data.barang), nama)
        setPesan({ teks: `${nama}.xlsx berhasil diunduh.` })
      } else {
        cetak(nama)
        setPesan({ teks: 'Jendela cetak dibuka. Pilih "Simpan sebagai PDF".' })
      }
    } catch {
      setPesan({ teks: 'Berkas belum bisa dibuat. Coba lagi sebentar.', galat: true })
    }
    setSibuk(false)
  }

  return (
    <div className="lp-ekspor">
      {[
        ['excel', 'Ekspor ke Excel'],
        ['pdf', 'Ekspor ke PDF'],
      ].map(([bentuk, teks]) => (
        <button
          key={bentuk}
          type="button"
          aria-disabled={alasan ? 'true' : undefined}
          aria-describedby={alasan ? 'lp-ekspor-alasan' : undefined}
          onClick={() => ekspor(bentuk)}
        >
          <img src={`/assets/analisa/${bentuk}.svg`} alt="" width="24" height="24" />
          {teks}
        </button>
      ))}
      {alasan ? <p id="lp-ekspor-alasan">{alasan}</p> : null}
      <p role="status" className={pesan?.galat ? 'lp-ekspor-gagal' : undefined}>
        {pesan?.teks}
      </p>
      {data?.jumlahBaris ? <LaporanCetak judul={judul} periode={periode} data={data} /> : null}
    </div>
  )
}
