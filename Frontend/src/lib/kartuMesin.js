export const BATAS_DIAM_MS = 5 * 60 * 1000

export const AWAL = { sibuk: false, hasil: null }

export function kartuMesin(keadaan, aksi) {
  switch (aksi.tipe) {
    case 'olah':
      return { ...keadaan, sibuk: true }
    case 'hasil':
      return { sibuk: false, hasil: aksi.hasil }
    case 'gagal':
      return { ...keadaan, sibuk: false }
    case 'tutup':
      return { ...keadaan, hasil: null }
    case 'ubah':
      if (keadaan.hasil?.kelompokId !== aksi.kelompokId) return keadaan
      return { ...keadaan, hasil: aksi.ubah(keadaan.hasil) }
    default:
      return keadaan
  }
}

export function tampilanKartu({ sibuk, hasil }) {
  if (sibuk) return 'mengolah'
  return hasil ? 'hasil' : 'ringkasan'
}
