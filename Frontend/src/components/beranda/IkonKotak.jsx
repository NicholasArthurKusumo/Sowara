export default function IkonKotak({ arah, krem = false }) {
  const dasar = `/assets/beranda/${arah}${krem ? '-krem' : ''}`
  return (
    <span className="br-kotak" aria-hidden="true">
      <img className="br-kotak-panah" src={`${dasar}-a.svg`} alt="" />
      <img className="br-kotak-isi" src={`${dasar}-b.svg`} alt="" />
    </span>
  )
}
