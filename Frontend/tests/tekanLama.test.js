import assert from 'node:assert/strict'
import test from 'node:test'
import { LONG_PRESS_MS, buatTekanLama } from '../src/lib/tekanLama.js'

function jam() {
  let sekarang = 0
  let tertunda = []
  let nomor = 0
  return {
    setTimer: (fn, ms) => {
      nomor += 1
      tertunda.push({ nomor, waktu: sekarang + ms, fn })
      return nomor
    },
    hapusTimer: (n) => {
      tertunda = tertunda.filter((t) => t.nomor !== n)
    },
    maju: (ms) => {
      sekarang += ms
      const siap = tertunda.filter((t) => t.waktu <= sekarang)
      tertunda = tertunda.filter((t) => t.waktu > sekarang)
      siap.forEach((t) => t.fn())
    },
  }
}

test('LONG_PRESS_MS adalah 3000', () => {
  assert.equal(LONG_PRESS_MS, 3000)
})

test('tahan 3000 ms memicu tahan dan naik melaporkan tahan agar klik diredam', () => {
  const j = jam()
  let tahan = 0
  const t = buatTekanLama({ saatTahan: () => (tahan += 1), setTimer: j.setTimer, hapusTimer: j.hapusTimer })
  t.turun(5, 5)
  j.maju(2999)
  assert.equal(tahan, 0)
  j.maju(1)
  assert.equal(tahan, 1)
  assert.equal(t.naik(), 'tahan')
})

test('lepas sebelum waktunya dihitung sebagai tekan biasa dan tidak memicu tahan', () => {
  const j = jam()
  let tahan = 0
  const t = buatTekanLama({ saatTahan: () => (tahan += 1), setTimer: j.setTimer, hapusTimer: j.hapusTimer })
  t.turun(0, 0)
  j.maju(1200)
  assert.equal(t.naik(), 'tekan')
  j.maju(5000)
  assert.equal(tahan, 0)
})

test('bergeser melewati ambang membatalkan tahan', () => {
  const j = jam()
  let tahan = 0
  const t = buatTekanLama({ saatTahan: () => (tahan += 1), setTimer: j.setTimer, hapusTimer: j.hapusTimer })
  t.turun(0, 0)
  t.geser(3, 3)
  j.maju(1000)
  t.geser(40, 0)
  j.maju(5000)
  assert.equal(tahan, 0)
  assert.equal(t.naik(), 'batal')
})

test('tekan baru setelah tahan dimulai dari nol', () => {
  const j = jam()
  let tahan = 0
  const t = buatTekanLama({ saatTahan: () => (tahan += 1), setTimer: j.setTimer, hapusTimer: j.hapusTimer })
  t.turun()
  j.maju(3000)
  t.naik()
  t.turun()
  assert.equal(t.naik(), 'tekan')
  assert.equal(tahan, 1)
})
