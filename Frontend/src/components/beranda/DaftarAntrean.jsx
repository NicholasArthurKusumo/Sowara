import { useEffect, useRef, useState } from 'react'
import Tag from '../ui/Tag.jsx'
import Tombol from '../ui/Tombol.jsx'
import BarisAntrean from './BarisAntrean.jsx'
import { awalHari, formatTanggal } from '../../lib/format.js'

const HARI_MS = 24 * 60 * 60 * 1000

function kelompokkan(antrean, sekarang) {
  const mulai = awalHari(sekarang)
  const hariIni = []
  const lama = new Map()
  for (const catatan of antrean) {
    if (catatan.dibuat >= mulai) {
      hariIni.push(catatan)
    } else {
      const kunci = awalHari(catatan.dibuat)
      if (!lama.has(kunci)) lama.set(kunci, [])
      lama.get(kunci).push(catatan)
    }
  }
  const urut = (a, b) => {
    const ragu = Number(b.ragu) - Number(a.ragu)
    return ragu !== 0 ? ragu : b.dibuat - a.dibuat
  }
  const hasil = [...lama.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([kunci, isi]) => ({
      kunci: String(kunci),
      judul:
        kunci === mulai - HARI_MS
          ? `Dari kemarin, ${formatTanggal(kunci, false)}`
          : `Dari ${formatTanggal(kunci, false)}`,
      lama: true,
      isi: [...isi].sort((a, b) => b.dibuat - a.dibuat),
    }))
  if (hariIni.length) {
    hasil.push({
      kunci: 'hari-ini',
      judul: 'Hari ini',
      lama: false,
      isi: [...hariIni].sort(urut),
    })
  }
  return hasil
}

export default function DaftarAntrean({
  antrean,
  daftarBarang,
  jumlahJelas,
  onKonfirmasi,
  onKonfirmasiSemua,
  onUbah,
  onHapus,
  onPilihKandidat,
  onTambahKeDaftar,
}) {
  const sekarang = Date.now()
  const kelompok = kelompokkan(antrean, sekarang)
  const daftarRef = useRef(null)
  const [meluap, setMeluap] = useState(false)
  const kosong = antrean.length === 0
  const banyakKelompok = kelompok.length > 1

  useEffect(() => {
    const el = daftarRef.current
    if (!el) return undefined
    const ukur = () => {
      const sisa = el.scrollHeight - el.clientHeight - el.scrollTop
      setMeluap(el.scrollHeight > el.clientHeight + 1 && sisa > 8)
    }
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(el)
    Array.from(el.children).forEach((anak) => pengamat.observe(anak))
    el.addEventListener('scroll', ukur, { passive: true })
    return () => {
      pengamat.disconnect()
      el.removeEventListener('scroll', ukur)
    }
  }, [antrean.length, kelompok.length])

  return (
    <section className="antrean" aria-labelledby="judul-antrean">
      <div className="antrean-isi">
        <div className="antrean-kepala">
          <div className="antrean-judul">
            <h2 id="judul-antrean">Belum dikonfirmasi</h2>
            {kosong ? null : <Tag>{antrean.length} catatan</Tag>}
          </div>
          {kosong ? null : (
            <>
              <p className="antrean-catatan">
                Yang ragu ditaruh paling atas dan tidak ikut dikonfirmasi sekaligus. Tidak ada yang tersimpan sebelum kamu konfirmasi.
              </p>
              {jumlahJelas > 0 ? (
                <Tombol varian="primer" penuh onClick={onKonfirmasiSemua}>
                  Konfirmasi semua yang jelas ({jumlahJelas})
                </Tombol>
              ) : null}
            </>
          )}
        </div>

        {kosong ? (
          <div className="antrean-kosong padat">
            <h3>Semua sudah rapi</h3>
            <p>
              Belum ada catatan yang menunggu. Ketuk mikrofon, lalu sebut barangnya. Contoh: “tiga Indomie goreng”.
            </p>
          </div>
        ) : (
          <>
            <div
              ref={daftarRef}
              className="antrean-daftar"
              tabIndex={0}
              role="region"
              aria-label="Daftar catatan belum dikonfirmasi"
            >
              {kelompok.map((grup) => (
                <div key={grup.kunci} className="antrean-grup">
                  {banyakKelompok || grup.lama ? (
                    <h3 className="antrean-grup-judul">{grup.judul}</h3>
                  ) : null}
                  <ul className="antrean-baris">
                    {grup.isi.map((catatan) => {
                      const barang = daftarBarang.find((b) => b.id === catatan.barangId) ?? null
                      const lama = grup.lama
                      return (
                        <BarisAntrean
                          key={catatan.id}
                          catatan={catatan}
                          barang={barang}
                          daftarBarang={daftarBarang}
                          ragu={catatan.ragu || lama}
                          alasan={catatan.alasan || (lama ? 'Belum dikonfirmasi dari kemarin.' : '')}
                          onKonfirmasi={() => onKonfirmasi(catatan)}
                          onUbah={() => onUbah(catatan)}
                          onHapus={() => onHapus(catatan)}
                          onPilihKandidat={onPilihKandidat}
                          onTambahKeDaftar={onTambahKeDaftar}
                        />
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <p className="antrean-gulir" aria-hidden={!meluap} data-tampil={meluap ? '' : undefined}>
              Scroll untuk melihat selanjutnya
            </p>
          </>
        )}
      </div>
    </section>
  )
}
