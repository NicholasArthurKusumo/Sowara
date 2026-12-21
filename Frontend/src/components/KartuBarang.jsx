import { useEffect, useRef } from 'react'
import { FotoBarang } from './barang/Foto.jsx'
import { buatTekanLama } from '../lib/tekanLama.js'
import { KATEGORI } from '../services/katalog.js'

export default function KartuBarang({ barang, varian = 'daftar', terpilih = false, onPilih, saatTahan }) {
  const redam = useRef(false)
  const tekan = useRef(null)
  const pegangan = useRef(saatTahan)
  pegangan.current = saatTahan
  if (!tekan.current && saatTahan) {
    tekan.current = buatTekanLama({
      saatTahan: () => {
        redam.current = true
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
        },
        onPointerMove: (e) => tekan.current.geser(e.clientX, e.clientY),
        onPointerUp: () => {
          redam.current = tekan.current.naik() !== 'tekan'
        },
        onPointerLeave: () => {
          tekan.current.batal()
          redam.current = false
        },
        onPointerCancel: () => {
          tekan.current.batal()
          redam.current = false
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
      {pilih ? (
        <span className="kb-kotak" aria-hidden="true">
          <img className="kb-kotak-garis" src="/assets/barang/kotak-kosong.svg" alt="" />
          {terpilih ? <img className="kb-kotak-centang" src="/assets/barang/kotak-centang.svg" alt="" /> : null}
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
