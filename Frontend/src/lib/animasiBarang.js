export const DURASI_KELUAR_KARTU = 220
export const DURASI_TATA_GRID = 300
export const DURASI_MORF_STATUS = 300
export const DURASI_SOROT_MEREK = 1000

export function jadwalHapus(boleh) {
  return boleh
    ? { animasi: true, keluar: DURASI_KELUAR_KARTU, tata: DURASI_TATA_GRID }
    : { animasi: false, keluar: 0, tata: 0 }
}

export function selisihPosisi(sebelum, sesudah) {
  return Object.entries(sesudah)
    .map(([id, b]) => {
      const a = sebelum[id]
      if (!a) return null
      const dx = a.x - b.x
      const dy = a.y - b.y
      return dx !== 0 || dy !== 0 ? { id, dx, dy } : null
    })
    .filter(Boolean)
}

export function perluMorf({ sebelum, sesudah, boleh }) {
  return Boolean(boleh) && sebelum != null && sesudah != null && sebelum !== sesudah
}

export function perluSorot({ perubahan, hapus }) {
  return !hapus && perubahan.length > 0
}
