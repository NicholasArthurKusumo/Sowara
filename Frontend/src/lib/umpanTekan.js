import { LONG_PRESS_MS } from './tekanLama.js'

export const JEDA_GESER_MS = 70

export function modeUmpanTekan(boleh) {
  return boleh ? 'cincin' : 'statis'
}

export function gayaCincin(durasi = LONG_PRESS_MS) {
  return { '--durasi': `${durasi}ms` }
}

export function jedaGeser(i, jeda = JEDA_GESER_MS) {
  return Math.max(0, i) * jeda
}
