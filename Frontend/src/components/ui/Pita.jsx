import Ikon from './Ikon.jsx'

export default function Pita({
  nada = 'netral',
  ikon = 'info',
  judul,
  aksi,
  genting = false,
  children,
}) {
  const kelas = nada === 'netral' ? 'pita' : `pita pita-${nada}`
  return (
    <div className={kelas} role={genting ? 'alert' : 'status'}>
      <Ikon nama={ikon} className="pita-ikon" />
      <div>
        {judul ? <p className="pita-judul">{judul}</p> : null}
        {children ? <p className="pita-isi">{children}</p> : null}
      </div>
      {aksi ? <div className="pita-aksi">{aksi}</div> : null}
    </div>
  )
}
