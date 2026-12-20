import { Tautan, pindah } from '../../lib/router.jsx'
import { keluar } from '../../services/auth.js'

export default function TombolCoba({ className = '', besar = false }) {
  const ukuran = besar
    ? 'min-h-16 px-8 text-xl desk:min-h-[clamp(64px,10svh,88px)] desk:min-w-[clamp(260px,24vw,360px)] desk:text-[clamp(1.25rem,1.8vw,1.6rem)]'
    : 'min-h-12 px-4 text-base md:px-7 md:text-lg'

  const klik = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    keluar()
    pindah('/coba', { tanpa: ['contoh', 'state'] })
  }

  return (
    <Tautan
      ke="/coba?keluar=1"
      onClick={klik}
      className={`inline-flex items-center justify-center rounded-full bg-pink font-bold whitespace-nowrap text-deep no-underline transition-colors hover:bg-[#f7a9c8] ${ukuran} ${className}`}
    >
      Coba Sowara
    </Tautan>
  )
}
