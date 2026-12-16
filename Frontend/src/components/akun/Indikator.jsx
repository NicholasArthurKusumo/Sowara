export default function Indikator({ langkah }) {
  return (
    <div className="indikator" role="img" aria-label={`Langkah ${langkah} dari 2`}>
      <span data-isi="" />
      <span data-isi={langkah === 2 ? '' : undefined} />
    </div>
  )
}
