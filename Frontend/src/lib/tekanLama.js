export const LONG_PRESS_MS = 3000
export const AMBANG_GESER_PX = 10

export function buatTekanLama({
  saatTahan,
  tunda = LONG_PRESS_MS,
  ambang = AMBANG_GESER_PX,
  setTimer = setTimeout,
  hapusTimer = clearTimeout,
} = {}) {
  let timer = null
  let awal = null
  let ditahan = false
  let dibatalkan = false

  function henti() {
    if (timer !== null) {
      hapusTimer(timer)
      timer = null
    }
  }

  return {
    turun(x = 0, y = 0) {
      henti()
      ditahan = false
      dibatalkan = false
      awal = { x, y }
      timer = setTimer(() => {
        timer = null
        ditahan = true
        saatTahan?.()
      }, tunda)
    },
    geser(x = 0, y = 0) {
      if (!awal || ditahan || dibatalkan) return
      if (Math.hypot(x - awal.x, y - awal.y) > ambang) {
        dibatalkan = true
        henti()
      }
    },
    naik() {
      henti()
      const hasil = ditahan ? 'tahan' : dibatalkan ? 'batal' : 'tekan'
      awal = null
      ditahan = false
      dibatalkan = false
      return hasil
    },
    batal() {
      henti()
      awal = null
      ditahan = false
      dibatalkan = false
    },
    sedangTahan: () => timer !== null,
  }
}
