import { useEffect, useId, useRef } from 'react'
import Ikon from './Ikon.jsx'
import { tutupDialogBergerak } from '../../lib/gerak.js'

export default function Dialog({ terbuka, onTutup, judul, children, kaki, kelas = '' }) {
  const ref = useRef(null)
  const judulId = useId()

  function tutupDenganGerak(sesudah) {
    tutupDialogBergerak(ref.current, sesudah)
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (terbuka && !el.open) {
      el.showModal()
      el.querySelector('[data-fokus]')?.focus()
    }
    if (!terbuka && el.open) el.close()
  }, [terbuka])

  return (
    <dialog
      ref={ref}
      className={`dialog kaca ${kelas}`.trim()}
      aria-labelledby={judulId}
      onCancel={(event) => {
        event.preventDefault()
        tutupDenganGerak(onTutup)
      }}
      onClick={(event) => {
        if (event.target === ref.current) tutupDenganGerak(onTutup)
      }}
    >
      {terbuka ? (
        <>
          <div className="dialog-kepala">
            <h2 id={judulId}>{judul}</h2>
            <button
              type="button"
              className="tombol tombol-teks tombol-ikon"
              aria-label="Tutup"
              onClick={() => tutupDenganGerak(onTutup)}
            >
              <Ikon nama="tutup" />
            </button>
          </div>
          <div className="dialog-badan">{children}</div>
          {kaki ? <div className="dialog-kaki">{kaki}</div> : null}
        </>
      ) : null}
    </dialog>
  )
}
