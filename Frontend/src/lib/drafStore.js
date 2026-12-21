export const KUNCI_DRAF = 'sowara.v1.draf'

export function buatDrafStore(ambilSimpanan = () => window.sessionStorage) {
  const pendengar = new Set()
  let mentah
  let cache = {}
  let cadangan = null

  function ambil() {
    let teks = cadangan
    if (teks === null) {
      try {
        teks = ambilSimpanan().getItem(KUNCI_DRAF)
      } catch {
        teks = null
      }
    }
    if (teks === mentah) return cache
    mentah = teks
    try {
      cache = JSON.parse(teks) ?? {}
    } catch {
      cache = {}
    }
    return cache
  }

  function atur(nilai) {
    const teks = JSON.stringify(nilai)
    try {
      ambilSimpanan().setItem(KUNCI_DRAF, teks)
      cadangan = null
    } catch {
      cadangan = teks
    }
    pendengar.forEach((fn) => fn())
  }

  function buang(kelompokId) {
    const { [kelompokId]: _, ...sisa } = ambil()
    atur(sisa)
  }

  function simpan(kelompok) {
    if (!kelompok.items.length) {
      buang(kelompok.kelompokId)
      return
    }
    atur({ ...ambil(), [kelompok.kelompokId]: kelompok })
  }

  function buangItem(kelompokId, uids) {
    const kelompok = ambil()[kelompokId]
    if (!kelompok) return
    simpan({ ...kelompok, items: kelompok.items.filter((i) => !uids.includes(i.uid)) })
  }

  function ubahItem(kelompokId, uid, bagian) {
    const kelompok = ambil()[kelompokId]
    if (!kelompok) return
    simpan({ ...kelompok, items: kelompok.items.map((i) => (i.uid === uid ? { ...i, ...bagian } : i)) })
  }

  function langganan(fn) {
    pendengar.add(fn)
    return () => pendengar.delete(fn)
  }

  function kosongkan() {
    try {
      ambilSimpanan().removeItem(KUNCI_DRAF)
    } catch {
      cadangan = null
    }
    cadangan = null
    mentah = undefined
    cache = {}
    pendengar.forEach((fn) => fn())
  }

  return { ambil, simpan, buang, buangItem, ubahItem, kosongkan, langganan }
}

export const KUNCI_TEKS = 'sowara.v1.teks'

export function buatTeksStore(ambilSimpanan = () => window.sessionStorage) {
  const cadangan = new Map()

  function semua() {
    try {
      return JSON.parse(ambilSimpanan().getItem(KUNCI_TEKS)) ?? {}
    } catch {
      return {}
    }
  }

  return {
    ambil: (kelompokId) => semua()[kelompokId] ?? cadangan.get(kelompokId) ?? null,
    simpan(kelompokId, teks) {
      cadangan.set(kelompokId, teks)
      try {
        ambilSimpanan().setItem(KUNCI_TEKS, JSON.stringify({ ...semua(), [kelompokId]: teks }))
      } catch {
        return
      }
    },
    kosongkan() {
      cadangan.clear()
      try {
        ambilSimpanan().removeItem(KUNCI_TEKS)
      } catch {
        return
      }
    },
  }
}

export const drafStore = buatDrafStore()
export const teksStore = buatTeksStore()
