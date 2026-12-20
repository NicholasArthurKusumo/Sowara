import { KATALOG } from './katalog.js'

export function normalisasi(teks) {
  return String(teks ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function jarak(a, b) {
  const baris = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    let sebelumnya = baris[0]
    baris[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const simpan = baris[j]
      baris[j] = Math.min(
        baris[j] + 1,
        baris[j - 1] + 1,
        sebelumnya + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      sebelumnya = simpan
    }
  }
  return baris[b.length]
}

function kataSama(cari, kata) {
  return cari === kata || (cari.length >= 4 && kata.startsWith(cari))
}

function jarakKata(cari, kata) {
  if (kataSama(cari, kata)) return 0
  if (cari.length < 5 || kata.length < 5) return null
  const j = jarak(cari, kata)
  return j <= 2 ? j : null
}

let indeksKatalog = null

export function indeksNama() {
  if (indeksKatalog) return indeksKatalog
  const entri = []
  const tambah = (produkId, merekId, teks, rasa = null) => {
    const kata = normalisasi(teks)
    if (kata.length) entri.push({ produkId, merekId, rasa, kata, kunci: kata.join(' ') })
  }
  for (const k of KATALOG) {
    tambah(k.produkId, null, k.nama)
    k.alias.forEach((alias) => tambah(k.produkId, null, alias))
    for (const m of k.merek) {
      const nama = [m.nama, ...m.alias]
      nama.forEach((n) => tambah(k.produkId, m.merekId, n))
      for (const rasa of m.rasa) {
        tambah(k.produkId, m.merekId, rasa, rasa)
        nama.forEach((n) => tambah(k.produkId, m.merekId, `${n} ${rasa}`, rasa))
      }
    }
  }
  indeksKatalog = entri
  return entri
}

function namaProduk(produkId) {
  return KATALOG.find((k) => k.produkId === produkId)?.nama ?? produkId
}

export function namaMerek(merekId) {
  if (!merekId) return null
  for (const k of KATALOG) {
    const m = k.merek.find((x) => x.merekId === merekId)
    if (m) return m.nama
  }
  return null
}

function unik(daftar) {
  return [...new Set(daftar)]
}

function ringkas(entriCocok) {
  const ids = unik(entriCocok.map((e) => e.produkId))
  const mereks = unik(entriCocok.map((e) => e.merekId))
  const rasas = unik(entriCocok.map((e) => e.rasa))
  const merekId = mereks.length === 1 ? mereks[0] : null
  const rasa = rasas.length === 1 ? rasas[0] : null
  if (ids.length > 1) {
    return { status: 'banyak', produkId: null, merekId, rasa, ids }
  }
  return { status: 'satu', produkId: ids[0], merekId, rasa, ids }
}

export function cocokkan(nama) {
  const cari = normalisasi(nama)
  const kosong = { status: 'tidak', produkId: null, merekId: null, rasa: null, ids: [] }
  if (cari.length === 0) return kosong
  const kunci = cari.join(' ')
  const indeks = indeksNama()

  const persis = indeks.filter((e) => e.kunci === kunci)
  if (persis.length) return ringkas(persis)

  const berisi = indeks.filter((e) =>
    cari.every((kata) => e.kata.some((k) => kataSama(kata, k))),
  )
  if (berisi.length) return ringkas(berisi)

  const peringkat = new Map()
  for (const e of indeks) {
    let total = 0
    let cocok = true
    for (const kata of cari) {
      let terbaik = null
      for (const k of e.kata) {
        const j = jarakKata(kata, k)
        if (j !== null && (terbaik === null || j < terbaik)) terbaik = j
      }
      if (terbaik === null) {
        cocok = false
        break
      }
      total += terbaik
    }
    if (cocok && (!peringkat.has(e.produkId) || total < peringkat.get(e.produkId))) {
      peringkat.set(e.produkId, total)
    }
  }
  if (peringkat.size) {
    const ids = [...peringkat.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id)
    return {
      status: 'mirip',
      produkId: ids[0],
      merekId: null,
      rasa: null,
      ids,
      pesan: `Mungkin maksudmu ${namaProduk(ids[0])}?`,
    }
  }
  return kosong
}

export function cocokkanTeks(nama, daftar, ambilNama) {
  const cari = normalisasi(nama)
  if (cari.length === 0) return []
  const kunci = cari.join(' ')
  const persis = daftar.filter((item) => normalisasi(ambilNama(item)).join(' ') === kunci)
  if (persis.length) return persis
  return daftar.filter((item) => {
    const kata = normalisasi(ambilNama(item))
    return cari.every((c) => kata.some((k) => kataSama(c, k)))
  })
}
