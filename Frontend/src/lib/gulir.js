import { useEffect, useState } from 'react'

export function useMedia(kueri) {
  const [cocok, setCocok] = useState(() => window.matchMedia(kueri).matches)
  useEffect(() => {
    const media = window.matchMedia(kueri)
    const ubah = () => setCocok(media.matches)
    ubah()
    media.addEventListener('change', ubah)
    return () => media.removeEventListener('change', ubah)
  }, [kueri])
  return cocok
}

export const jepit = (n) => Math.min(1, Math.max(0, n))
