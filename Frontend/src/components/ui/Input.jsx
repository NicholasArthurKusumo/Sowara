import { useId, useState } from 'react'
import Ikon from './Ikon.jsx'

export default function Input({
  label,
  ikon,
  galat,
  bantuan,
  type = 'text',
  className = '',
  ...sisa
}) {
  const id = useId()
  const galatId = `${id}-galat`
  const [tampil, setTampil] = useState(false)
  const sandi = type === 'password'
  const tipe = sandi && tampil ? 'text' : type

  return (
    <div className={`isian ${className}`.trim()} data-galat={galat ? '' : undefined}>
      <label className="isian-label" htmlFor={id}>
        {label}
      </label>
      <div
        className="isian-kotak"
        data-ikon={ikon ? '' : undefined}
        data-aksi={sandi ? '' : undefined}
      >
        {ikon ? <Ikon nama={ikon} className="isian-ikon" /> : null}
        <input
          id={id}
          type={tipe}
          className="isian-kontrol"
          aria-invalid={galat ? 'true' : undefined}
          aria-describedby={[bantuan && `${id}-bantuan`, galat && galatId].filter(Boolean).join(' ') || undefined}
          {...sisa}
        />
        {sandi ? (
          <button
            type="button"
            className="isian-aksi"
            aria-label={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={tampil}
            onClick={() => setTampil(!tampil)}
          >
            <Ikon nama={tampil ? 'mata-mati' : 'mata'} ukuran={28} />
          </button>
        ) : null}
      </div>
      {bantuan ? (
        <p id={`${id}-bantuan`} className="isian-bantuan">
          {bantuan}
        </p>
      ) : null}
      <div id={galatId} aria-live="polite">
        {galat ? (
          <p className="isian-galat">
            <Ikon nama="peringatan" ukuran={18} />
            <span>{galat}</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
