import { useLayoutEffect, useRef } from 'react'
import { PESAN_GALAT, PESAN_OFFLINE } from '../../lib/status.js'
import { useOnline, usePengumuman } from '../../lib/useStatus.js'

export function Spinner() {
  return <span className="spinner-proses" aria-hidden="true" />
}

export function IsiTombol({ sibuk, children }) {
  if (!sibuk) return children
  return (
    <span className="isi-proses">
      <Spinner />
      Memproses...
    </span>
  )
}

export function GalatForm({ pesan = PESAN_GALAT, onUlang }) {
  return (
    <div className="galat-form" role="alert">
      <p>{pesan}</p>
      {onUlang ? (
        <button type="button" className="galat-form-ulang" onClick={onUlang}>
          Coba lagi
        </button>
      ) : null}
    </div>
  )
}

export function PesanKosong({ as: Tag = 'div', kelas = '', pesan, label, onKlik }) {
  return (
    <Tag className={`kosong-keadaan ${kelas}`.trim()}>
      <span>{pesan}</span>
      {label ? (
        <button type="button" className="kosong-tombol" onClick={onKlik}>
          {label}
        </button>
      ) : null}
    </Tag>
  )
}

export function JalurStatus() {
  const online = useOnline()
  const pesan = usePengumuman()
  const banner = useRef(null)

  useLayoutEffect(() => {
    const akar = document.documentElement
    if (online || !banner.current) {
      akar.style.removeProperty('--status-t')
      return undefined
    }
    const ukur = () => akar.style.setProperty('--status-t', `${banner.current.offsetHeight}px`)
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(banner.current)
    return () => {
      pengamat.disconnect()
      akar.style.removeProperty('--status-t')
    }
  }, [online])

  return (
    <>
      <div className="status-offline-jalur" role="status">
        {online ? null : (
          <p className="status-offline" ref={banner}>
            {PESAN_OFFLINE}
          </p>
        )}
      </div>
      <div className="konfirmasi-jalur" role="status" aria-live="polite">
        {pesan ? <p className="konfirmasi">{pesan}</p> : null}
      </div>
    </>
  )
}
