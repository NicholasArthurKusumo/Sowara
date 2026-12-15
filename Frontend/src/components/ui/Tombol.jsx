import Ikon from './Ikon.jsx'

export default function Tombol({
  varian = 'sekunder',
  ikon,
  penuh = false,
  className = '',
  children,
  type = 'button',
  ...sisa
}) {
  const kelas = [
    'tombol',
    `tombol-${varian}`,
    penuh ? 'tombol-penuh' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button type={type} className={kelas} {...sisa}>
      {ikon ? <Ikon nama={ikon} ukuran={18} /> : null}
      {children}
    </button>
  )
}
