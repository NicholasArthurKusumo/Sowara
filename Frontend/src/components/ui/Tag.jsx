import Ikon from './Ikon.jsx'

export default function Tag({ nada = 'netral', ikon, children }) {
  const kelas = nada === 'netral' ? 'tag' : `tag tag-${nada}`
  return (
    <span className={kelas}>
      {ikon ? <Ikon nama={ikon} ukuran={14} /> : null}
      {children}
    </span>
  )
}
