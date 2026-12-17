import TombolCoba from './TombolCoba.jsx'
import { Tautan } from '../../lib/router.jsx'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 h-(--nav) bg-white">
      <nav aria-label="Navigasi utama" className="relative mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-4 md:px-8 desk:px-36">
        <Tautan ke="/" className="inline-flex min-h-11 items-center text-xl font-extrabold no-underline md:text-3xl desk:text-[2.75rem]">
          <span className="grid">
            <span className="merek-hijau col-start-1 row-start-1 flex items-center gap-2.5 text-deep">
              <img className="h-8 w-auto md:h-10" src="/assets/sowara-logo-bold.svg" alt="" width="406" height="469" />
              Sowara
            </span>
            <span className="merek-putih col-start-1 row-start-1 flex items-center gap-2.5 text-white" aria-hidden="true">
              <img className="h-8 w-auto md:h-10" src="/assets/sowara-logo-light-bold.svg" alt="" width="406" height="469" />
              Sowara
            </span>
          </span>
        </Tautan>
        <TombolCoba />
      </nav>
    </header>
  )
}
