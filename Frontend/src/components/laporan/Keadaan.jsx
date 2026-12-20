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

export function Ekspor() {
  return (
    <div className="lp-ekspor">
      {[
        ['excel', 'Ekspor ke Excel'],
        ['pdf', 'Ekspor ke PDF'],
      ].map(([ikon, teks]) => (
        <button key={ikon} type="button" aria-disabled="true" aria-describedby="lp-ekspor-alasan">
          <img src={`/assets/analisa/${ikon}.svg`} alt="" width="24" height="24" />
          {teks}
        </button>
      ))}
      <p id="lp-ekspor-alasan">Segera hadir</p>
    </div>
  )
}
