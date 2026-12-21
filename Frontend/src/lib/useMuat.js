import { useCallback, useEffect, useState } from 'react'
import { useOnline } from './useStatus.js'

export function useMuat(ambil, kunci = '') {
  const [hasil, setHasil] = useState({ kunci: null })
  const [ulangan, setUlangan] = useState(0)
  const online = useOnline()

  useEffect(() => {
    const pemutus = new AbortController()
    ambil(pemutus.signal).then(
      (data) => {
        if (!pemutus.signal.aborted) setHasil({ kunci, data })
      },
      (galat) => {
        if (!pemutus.signal.aborted) setHasil((lama) => (lama.kunci === kunci && lama.data ? lama : { kunci, galat: galat.message }))
      },
    )
    return () => pemutus.abort()
  }, [kunci, ulangan, online])

  const ulang = useCallback((senyap = false) => {
    if (senyap !== true) setHasil({ kunci: null })
    setUlangan((n) => n + 1)
  }, [])

  const cocok = hasil.kunci === kunci
  return { siap: cocok, data: cocok ? hasil.data : undefined, galat: cocok ? hasil.galat : undefined, ulang }
}
