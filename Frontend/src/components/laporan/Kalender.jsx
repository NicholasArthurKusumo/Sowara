import { useEffect, useRef, useState } from 'react'
import { gerakFokus, geserBulan, hariIni, kalender, namaBulan, tanggalHariBulan } from '../../lib/tanggal.js'
import { useTerawal } from '../../lib/jendelaData.js'
import { pindah } from '../../lib/router.jsx'

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export default function Kalender({ tanggal, terpilih = [tanggal] }) {
  const sekarang = hariIni()
  const terawal = useTerawal()
  const [lihat, setLihat] = useState({ dari: tanggal, bulan: tanggal.slice(0, 7), fokus: tanggal })
  const akar = useRef(null)
  const perluFokus = useRef(false)

  if (lihat.dari !== tanggal) setLihat({ dari: tanggal, bulan: tanggal.slice(0, 7), fokus: tanggal })

  useEffect(() => {
    if (!perluFokus.current) return
    perluFokus.current = false
    akar.current.querySelector(`[data-tanggal="${lihat.fokus}"]`)?.focus()
  }, [lihat])

  const sel = kalender(lihat.bulan, undefined, terawal)
  const terbaru = lihat.bulan >= sekarang.slice(0, 7)
  const awalBulan = Boolean(terawal) && lihat.bulan <= terawal.slice(0, 7)
  const fokus = lihat.fokus.startsWith(lihat.bulan) ? lihat.fokus : `${lihat.bulan}-01`

  function ganti(n) {
    if (n > 0 && terbaru) return
    if (n < 0 && awalBulan) return
    setLihat({ ...lihat, bulan: geserBulan(lihat.bulan, n) })
  }

  function tekan(event) {
    if (!event.key.startsWith('Arrow') || !event.target.dataset.tanggal) return
    event.preventDefault()
    const tujuan = gerakFokus(event.target.dataset.tanggal, event.key, undefined, terawal)
    perluFokus.current = true
    setLihat({ ...lihat, bulan: tujuan.slice(0, 7), fokus: tujuan })
  }

  const minggu = Array.from({ length: Math.ceil(sel.length / 7) }, (_, i) => sel.slice(i * 7, i * 7 + 7))

  return (
    <section className="lp-kartu lp-kalender" aria-labelledby="lp-kalender-judul">
      <div className="lp-kalender-kepala">
        <img src="/assets/analisa/kalender.svg" alt="" width="20" height="20" />
        <h2 id="lp-kalender-judul">Kalender</h2>
        <p>Hari ini: {tanggalHariBulan(sekarang)}</p>
      </div>
      <div className="lp-bulan">
        <button
          type="button"
          aria-label="Bulan sebelumnya"
          aria-disabled={awalBulan || undefined}
          aria-describedby={awalBulan ? 'lp-kalender-batas' : undefined}
          onClick={() => ganti(-1)}
        >
          ‹
        </button>
        <p aria-live="polite">{namaBulan(lihat.bulan)}</p>
        <button
          type="button"
          aria-label="Bulan berikutnya"
          aria-disabled={terbaru || undefined}
          aria-describedby="lp-kalender-alasan"
          onClick={() => ganti(1)}
        >
          ›
        </button>
      </div>
      <table role="grid" ref={akar} onKeyDown={tekan} aria-label={namaBulan(lihat.bulan)}>
        <thead>
          <tr>
            {HARI.map((h) => (
              <th key={h} scope="col" abbr={h}>
                {h.slice(0, 1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {minggu.map((baris, i) => (
            <tr key={i}>
              {baris.map((s, j) => (
                <td key={s?.tanggal ?? j}>
                  {s ? (
                    <button
                      type="button"
                      data-tanggal={s.tanggal}
                      tabIndex={s.tanggal === fokus ? 0 : -1}
                      aria-label={`${tanggalHariBulan(s.tanggal)}${terpilih.includes(s.tanggal) ? ', terpilih' : ''}`}
                      data-terpilih={terpilih.includes(s.tanggal) || undefined}
                      aria-current={s.tanggal === tanggal ? 'date' : undefined}
                      aria-disabled={s.mati || undefined}
                      onClick={() => {
                        if (!s.mati) pindah(`/analisa/harian?tanggal=${s.tanggal}`)
                      }}
                    >
                      {s.hari}
                    </button>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lp-kalender-kaki">
        <span>
          <i aria-hidden="true" />
          Tanggal terpilih
        </span>
        <span id="lp-kalender-alasan">Tanggal setelah hari ini belum bisa dipilih.</span>
        {terawal ? <span id="lp-kalender-batas">Data lebih dari 30 hari disembunyikan (pengaturan Simpan untuk 1 bulan).</span> : null}
      </p>
    </section>
  )
}
