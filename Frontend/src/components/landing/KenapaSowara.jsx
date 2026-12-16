const PERNYATAAN = [
  'Tidak ada yang tersimpan tanpa konfirmasimu.',
  'Catatan yang meragukan diberi tanda, bukan ditebak diam-diam.',
  'Catatan kemarin yang belum dicek tidak dikonfirmasi otomatis.',
  'Hasilnya bisa diekspor ke Excel kapan saja.',
]

export default function KenapaSowara() {
  return (
    <section id="kenapa-sowara" className="bagian" aria-labelledby="judul-kenapa">
      <h2 id="judul-kenapa" className="judul-panjang">
        Tangan sedang sibuk melayani pembeli? Cukup ucapkan, Sowara yang mencatat.
      </h2>
      <div className="kenapa-isi">
        <p className="kenapa-paragraf">
          Sowara dibuat supaya pencatatan ikut kecepatan warung, tanpa mengorbankan ketelitian.
        </p>
        <ul className="pernyataan">
          {PERNYATAAN.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
