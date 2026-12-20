export function Kerangka({ label, baris = 3 }) {
  return (
    <div className="lp-kerangka" aria-busy="true" aria-label={label}>
      {Array.from({ length: baris }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}

export function Galat({ pesan, onUlang }) {
  return (
    <div className="lp-galat" role="alert">
      <p>{pesan}</p>
      <button type="button" onClick={onUlang}>
        Coba lagi
      </button>
    </div>
  )
}

export function Petunjuk({ teks = 'Ketuk untuk melihat detail' }) {
  return (
    <span className="lp-petunjuk">
      {teks}
      <img src="/assets/analisa/detail.svg" alt="" width="11" height="11" />
    </span>
  )
}
