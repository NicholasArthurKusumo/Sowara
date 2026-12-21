import { useEffect, useRef, useState } from 'react'
import { FotoBarang } from './barang/Foto.jsx'
import { bolehGerak } from '../lib/gerak.js'
import { buatTekanLama } from '../lib/tekanLama.js'
import { gayaCincin, modeUmpanTekan } from '../lib/umpanTekan.js'
import { KATEGORI } from '../services/katalog.js'

export default function KartuBarang({ barang, varian = 'daftar', terpilih = false, onPilih, saatTahan }) {
  const [menahan, setMenahan] = useState(null)
  const redam = useRef(false)
  const tekan = useRef(null)
  const pegangan = useRef(saatTahan)
  pegangan.current = saatTahan
  if (!tekan.current && saatTahan) {
    tekan.current = buatTekanLama({
      saatTahan: () => {
        redam.current = true
        setMenahan(null)
        pegangan.current?.(barang.id)
      },
    })
  }
  useEffect(() => () => tekan.current?.batal(), [])

  const pilih = varian === 'pilih'
  const label = KATEGORI[barang.kategori?.[0]] ?? ''
  const tahan = tekan.current
    ? {
        onPointerDown: (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return
          redam.current = false
          tekan.current.turun(e.clientX, e.clientY)
          setMenahan(modeUmpanTekan(bolehGerak()))
        },
        onPointerMove: (e) => {
          tekan.current.geser(e.clientX, e.clientY)
          if (!tekan.current.sedangTahan()) setMenahan(null)
        },
        onPointerUp: () => {
          redam.current = tekan.current.naik() !== 'tekan'
          setMenahan(null)
        },
        onPointerLeave: () => {
          tekan.current.batal()
          redam.current = false
          setMenahan(null)
        },
        onPointerCancel: () => {
          tekan.current.batal()
          redam.current = false
          setMenahan(null)
        },
        onKeyDown: () => {
          redam.current = false
        },
        onContextMenu: (e) => e.preventDefault(),
      }
    : {}

  return (
    <button
      type="button"
      className="kb"
      data-varian={varian}
      data-terpilih={terpilih ? '' : undefined}
      data-tahan={menahan ?? undefined}
      {...(pilih ? { role: 'checkbox', 'aria-checked': Boolean(terpilih) } : {})}
      onClick={() => {
        if (redam.current) {
          redam.current = false
          return
        }
        onPilih(barang.id)
      }}
      {...tahan}
    >
      <span className="kb-label">{label}</span>
      {menahan === 'cincin' ? (
        <svg className="kb-cincin" viewBox="0 0 36 36" style={gayaCincin()} aria-hidden="true" focusable="false">
          <circle className="kb-cincin-latar" cx="18" cy="18" r="17" />
          <circle className="kb-cincin-jalur" cx="18" cy="18" r="12" />
          <circle className="kb-cincin-isi" cx="18" cy="18" r="12" pathLength="1" />
        </svg>
      ) : null}
      {pilih ? (
        <span className="kb-kotak" aria-hidden="true">
          <img className="kb-kotak-garis" src="/assets/barang/kotak-kosong.svg" alt="" />
          <svg className="kb-kotak-centang" viewBox="0 0 37 28" focusable="false">
            <path d="M1 14L5.375 9.66667L14.125 18.3333L31.625 1L36 5.33333L14.125 27L1 14Z" pathLength="1" />
          </svg>
        </span>
      ) : null}
      <span className="kb-dalam">
        <span className="kb-foto">
          <FotoBarang item={barang} />
        </span>
        <span className="kb-nama">{barang.nama}</span>
        {pilih ? null : <span className="kb-lihat">Lihat Detail Item</span>}
      </span>
    </button>
  )
}
