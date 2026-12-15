export function normalisasi(teks) {
  return String(teks ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function jarak(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2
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

function kataCocok(kataCari, kataBarang) {
  if (kataCari === kataBarang) return true
  if (kataCari.length >= 4 && kataBarang.startsWith(kataCari)) return true
  if (kataBarang.length >= 4 && kataCari.startsWith(kataBarang)) return true
  if (kataCari.length >= 5 && jarak(kataCari, kataBarang) <= 1) return true
  return false
}

export function cocokkan(nama, daftar, ambilNama = (item) => item.nama) {
  const cari = normalisasi(nama)
  if (cari.length === 0) return { status: 'tidak', ids: [] }
  const kunci = cari.join(' ')

  const persis = daftar.filter(
    (item) => normalisasi(ambilNama(item)).join(' ') === kunci,
  )
  if (persis.length === 1) return { status: 'satu', ids: [persis[0].id] }

  const kandidat = daftar.filter((item) => {
    const kataBarang = normalisasi(ambilNama(item))
    return cari.every((kata) => kataBarang.some((b) => kataCocok(kata, b)))
  })
  if (kandidat.length === 1) return { status: 'satu', ids: [kandidat[0].id] }
  if (kandidat.length > 1)
    return { status: 'banyak', ids: kandidat.map((item) => item.id) }
  return { status: 'tidak', ids: [] }
}
