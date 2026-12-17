import TombolCoba from './TombolCoba.jsx'
import Coretan from './Coretan.jsx'

export default function Ajakan({ gerak = false }) {
  return (
    <div className="lapis lapis-4">
      <section className="lembar naik kertas relative overflow-hidden text-green" aria-labelledby="judul-ajakan">
        <div className="pointer-events-none absolute top-0 -right-[3%] w-[45%] desk:w-[min(38%,calc(var(--tinggi)*0.56))]" aria-hidden="true">
          <Coretan nama="4-atas" gerak={gerak} />
        </div>
        <div className="pointer-events-none absolute bottom-0 left-0 w-[40%] desk:w-[min(32.6%,calc(var(--tinggi)*0.42))]" aria-hidden="true">
          <Coretan nama="4-bawah" gerak={gerak} />
        </div>
        <div className="relative mx-auto flex min-h-[60svh] max-w-[1440px] flex-col justify-center gap-10 px-4 pt-[48vw] pb-[calc(36vw+1rem)] md:px-8 desk:min-h-(--tinggi) desk:gap-[min(6rem,8svh)] desk:px-[6.8%] desk:py-[min(6rem,6svh)]">
          <h2 id="judul-ajakan" className="tahap desk:text-[min(7.8vw,13svh,7rem)] text-[clamp(2.25rem,10vw,3.5rem)] leading-[1.07] font-extrabold tracking-[-0.02em] md:max-w-[9.5em] md:text-[clamp(3.5rem,7.8vw,7rem)]">
            Siap mencatat tanpa mengetik ataupun menulis?
          </h2>
          <div className="tahap flex h-12 items-start justify-center">
            <TombolCoba besar className="w-full md:w-auto md:min-w-[16rem]" />
          </div>
        </div>
      </section>
    </div>
  )
}
