import Coretan from './Coretan.jsx'

const LABEL = 'M58 0H275L333 58V451H0V58ZM166.5 34a22 22 0 1 0 0.01 0Z'

const KARTU = [
  { teks: 'Tidak ada data yang tersimpan tanpa kamu konfirmasi.', isi: 'var(--l-cream)', tulisan: 'text-deep' },
  { teks: 'Catatan yang meragukan diberi tanda, bukan ditebak diam-diam.', isi: 'var(--l-pink)', tulisan: 'text-light' },
  { teks: 'Catatan kemarin yang belum dicek tidak dikonfirmasi otomatis.', isi: 'var(--l-green)', tulisan: 'text-light', tepi: 'var(--l-cream)' },
  { teks: 'Hasilnya bisa diekspor ke Excel kapan saja.', isi: 'var(--l-pink)', tulisan: 'text-light' },
]

export default function KenapaSowara({ gerak = false, lapis = false, sempit = false }) {
  return (
    <div id="kenapa-sowara" className="lapis lapis-3">
      <section className="lembar naik titik gelap desk:[--lebar-coretan:min(calc(min(100vw,1440px)*0.964+max(0px,(100vw-1440px)/2)-38.5rem),calc(var(--tinggi)*1.58))] relative overflow-hidden bg-deep text-light" aria-labelledby="judul-kenapa">
        <div className="coretan-atas-3 pointer-events-none absolute top-0 right-0 w-[55%] desk:w-[min(50%,calc(var(--tinggi)*0.8))]" aria-hidden="true">
          <Coretan nama="3-bawah" gerak={gerak} />
        </div>
        <div className="coretan-bawah-3 pointer-events-none absolute bottom-0 left-0 w-[60%] desk:w-(--lebar-coretan)" aria-hidden="true">
          <Coretan nama="3-atas" />
        </div>
        <div className="isi-kenapa relative mx-auto flex min-h-[60svh] max-w-[1440px] flex-col justify-between gap-12 desk:grid desk:grid-cols-[minmax(0,1fr)_34rem] desk:grid-rows-[auto_1fr] desk:gap-x-6 px-4 pt-[30vw] pb-[24vw] md:px-8 desk:min-h-(--tinggi) desk:gap-[min(3rem,2.5svh)] desk:px-[6%] desk:pt-[min(6rem,7svh)] desk:pb-[min(2.5rem,3svh)]">
          <h2 id="judul-kenapa" className="tahap desk:col-start-1 desk:row-start-1 desk:max-w-[16em] desk:text-[min(4.45vw,6.6svh,4rem)] max-w-[13em] text-[clamp(2rem,8vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.01em] md:text-[clamp(3rem,4.45vw,4rem)]">
            Tangan sedang sibuk melayani pembeli? <span className="text-pink">Cukup ucapkan,</span> biar Sowara yang catat.
          </h2>
          <ul className="tumpukan w-full self-center md:max-w-[34rem] desk:col-start-2 desk:row-span-2 desk:row-start-1">
            {KARTU.map((k, i) => (
              <li key={k.teks} className={`label-harga ${lapis || sempit ? '' : 'tahap'}`} style={{ '--urut': i }}>
                <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 333 451" aria-hidden="true" focusable="false">
                  <path d={LABEL} fill={k.isi} fillRule="evenodd" stroke={k.tepi ?? 'none'} strokeWidth="2" />
                </svg>
                <span className={`label-teks ${k.tulisan}`}>{k.teks}</span>
              </li>
            ))}
          </ul>
          <p className="tahap relative max-w-[24em] desk:col-start-1 desk:row-start-2 desk:self-end desk:-translate-y-[calc(var(--lebar-coretan)*0.358-0.5rem)] text-base leading-normal text-light desk:-translate-x-[15%] desk:text-lg">
            Sowara dibuat supaya pencatatan ikut kecepatan warung, tanpa mengorbankan ketelitian.
          </p>
        </div>
      </section>
    </div>
  )
}
