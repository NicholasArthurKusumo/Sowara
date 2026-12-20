import { Suspense, lazy, useEffect, useState } from 'react'
import Gelombang from './Gelombang.jsx'
import MicFallback from '../../three/MicFallback.jsx'
import BatasGalat from '../../lib/BatasGalat.jsx'

const MicKartu = lazy(() => import('../../three/MicKartu.jsx'))
const NAIK = ['[--naik:80px]', '[--naik:120px]', '[--naik:160px]']

const LANGKAH = [
  {
    judul: 'Ketuk mikrofon, lalu bicara',
    isi: 'Sebut barang dan jumlahnya, misalnya “tiga Indomie goreng, dua telur”. Sowara berhenti sendiri saat kamu diam sebentar.',
  },
  {
    judul: 'Cek di antrean Belum dikonfirmasi',
    isi: 'Setiap suara masuk ke antrean dulu. Yang Sowara ragukan ditaruh paling atas dengan tanda peringatan.',
  },
  {
    judul: 'Konfirmasi, stok ikut rapi',
    isi: 'Stok dan penjualan baru berubah setelah kamu menekan Konfirmasi. Hasilnya bisa diekspor ke Excel.',
  },
]

export default function CaraKerja({ lapis = false, jumlah = 0, pakai3D = false }) {
  const [micSiap, setMicSiap] = useState(false)
  const [muat, setMuat] = useState(false)

  useEffect(() => {
    if (!pakai3D || muat) return undefined
    const mulai = () => setMuat(true)
    if (document.readyState === 'complete') {
      const id = window.setTimeout(mulai, 0)
      return () => window.clearTimeout(id)
    }
    window.addEventListener('load', mulai, { once: true })
    return () => window.removeEventListener('load', mulai)
  }, [pakai3D, muat])

  return (
    <div id="cara-kerja" className="lapis lapis-2">
      <section className="lembar naik relative overflow-hidden bg-white text-deep" aria-labelledby="judul-cara-kerja">
        <div className="mx-auto flex min-h-[60svh] max-w-[1440px] flex-col justify-between gap-6 desk:min-h-(--tinggi) desk:gap-[min(1.5rem,2.5svh)]">
          <Gelombang />
          <div className="relative z-10 flex flex-col gap-8 px-4 md:px-6 desk:gap-[min(2rem,3svh)]">
            <div className="tahap desk:pr-[13%]">
              <h2 id="judul-cara-kerja" className="text-[clamp(2.25rem,11vw,3.5rem)] leading-none font-extrabold tracking-[-0.02em] md:text-right md:text-[clamp(3rem,min(8.3vw,11svh),7.5rem)] desk:text-[clamp(2.5rem,min(6.6vw,9.6svh),7rem)]">
                Bagaimana <br className="max-md:hidden" />
                SOWARA Bekerja
              </h2>
            </div>
            <div className="flex items-stretch gap-6">
              <ol className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-3 desk:gap-5">
                {LANGKAH.map((l, i) => (
                  <li
                    key={l.judul}
                    className={`flex flex-col gap-3 rounded-2xl bg-green p-5 text-light desk:gap-[min(0.75rem,1.4svh)] desk:p-[clamp(0.875rem,2.6svh,1.75rem)] ${lapis ? `kartu ${NAIK[i]}` : 'tahap'}`}
                    data-tampil={lapis && i < jumlah ? '' : undefined}
                  >
                    <span className="text-6xl leading-none font-extrabold desk:text-[clamp(2.5rem,7.5svh,4.5rem)]" aria-hidden="true">
                      {i + 1}
                    </span>
                    <h3 className="text-2xl leading-tight font-extrabold desk:text-[clamp(1.25rem,3.2svh,1.75rem)]">{l.judul}</h3>
                    <p className="text-base leading-normal desk:text-[clamp(1rem,2.8svh,1.125rem)] desk:leading-snug">{l.isi}</p>
                  </li>
                ))}
              </ol>
              <div className="relative hidden w-[clamp(9rem,13vw,14rem)] shrink-0 desk:block" aria-hidden="true">
                {micSiap ? null : (
                  <div className="absolute inset-0 rotate-6">
                    <MicFallback />
                  </div>
                )}
                {muat && pakai3D ? (
                  <BatasGalat>
                    <Suspense fallback={null}>
                      <MicKartu langkah={lapis ? jumlah : 0} onSiap={() => setMicSiap(true)} />
                    </Suspense>
                  </BatasGalat>
                ) : null}
              </div>
            </div>
          </div>
          <Gelombang bawah />
        </div>
      </section>
    </div>
  )
}
