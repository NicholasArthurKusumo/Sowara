export default function Kosong({ judul, children }) {
  return (
    <div className="halaman-kosong">
      <h1>{judul}</h1>
      {children}
    </div>
  )
}
