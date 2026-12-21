import { test } from 'node:test'
import assert from 'node:assert/strict'

const memori = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (memori.has(k) ? memori.get(k) : null),
    setItem: (k, v) => memori.set(k, String(v)),
    removeItem: (k) => memori.delete(k),
    clear: () => memori.clear(),
    key: (i) => [...memori.keys()][i] ?? null,
    get length() {
      return memori.size
    },
  },
  addEventListener() {},
  removeEventListener() {},
}

const { sesiStore } = await import('../src/store/index.js')
const { keluarKeLanding } = await import('../src/services/auth.js')
const { tentukanTujuan } = await import('../src/lib/penjaga.js')

const warung = { onboardingSelesai: true }

test('keluar mendarat di landing dengan replace, bukan ke /masuk', () => {
  sesiStore.atur({ akunId: 'a1' })
  const panggilan = []
  keluarKeLanding((tujuan, opsi) => panggilan.push({ tujuan, opsi, sesiSaatPindah: sesiStore.ambil() }))
  assert.equal(panggilan.length, 1)
  assert.equal(panggilan[0].tujuan, '/')
  assert.equal(panggilan[0].opsi.ganti, true)
  assert.equal(sesiStore.ambil(), null)
})

test('navigasi terjadi sebelum sesi dihapus supaya penjaga tidak sempat ke /masuk', () => {
  sesiStore.atur({ akunId: 'a1' })
  let sesiSaatPindah
  keluarKeLanding(() => {
    sesiSaatPindah = sesiStore.ambil()
  })
  assert.deepEqual(sesiSaatPindah, { akunId: 'a1' })
  assert.equal(sesiStore.ambil(), null)
})

test('setelah keluar landing tidak dialihkan oleh penjaga', () => {
  assert.equal(tentukanTujuan('/', { akses: 'publik' }, null, warung), null)
})

test('halaman terlindungi tanpa sesi tetap diarahkan ke login', () => {
  assert.equal(tentukanTujuan('/beranda', { akses: 'app' }, null, warung), '/masuk')
  assert.equal(tentukanTujuan('/barang/3', { akses: 'app' }, null, warung), '/masuk')
  assert.equal(tentukanTujuan('/onboarding/warung', { akses: 'masuk' }, null, warung), '/masuk')
})

test('halaman terlindungi dengan sesi tidak dialihkan', () => {
  assert.equal(tentukanTujuan('/beranda', { akses: 'app' }, { akunId: 'a1' }, warung), null)
})
