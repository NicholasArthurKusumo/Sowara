import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bacaMerekSembunyi,
  bacaSembunyi,
  kunciWarung,
  sembunyikan,
  sembunyikanMerek,
  tampilkanLagi,
  tampilkanMerekLagi,
  terapkanSembunyi,
} from '../src/lib/barangSembunyi.js'

function simpanan() {
  const isi = new Map()
  return { getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v), isi }
}

test('daftar sembunyi tersimpan dan terbaca lagi dari penyimpanan', () => {
  const s = simpanan()
  sembunyikan('akun-1', [3, 4], s)
  assert.deepEqual(bacaSembunyi('akun-1', s), [3, 4])
  sembunyikan('akun-1', [4, 5], s)
  assert.deepEqual(bacaSembunyi('akun-1', s), [3, 4, 5])
})

test('kunci per warung tidak saling bocor', () => {
  const s = simpanan()
  sembunyikan('akun-1', [1], s)
  assert.deepEqual(bacaSembunyi('akun-2', s), [])
  assert.equal(kunciWarung({ akunId: 'a9' }), 'a9')
  assert.equal(kunciWarung(null), 'tamu')
})

test('terapkanSembunyi membuang barang tersembunyi dan tampilkanLagi mengembalikannya', () => {
  const s = simpanan()
  const daftar = [{ id: 1 }, { id: 2 }, { id: 3 }]
  sembunyikan('w', [2], s)
  assert.deepEqual(terapkanSembunyi(daftar, bacaSembunyi('w', s)).map((b) => b.id), [1, 3])
  tampilkanLagi('w', [2], s)
  assert.deepEqual(terapkanSembunyi(daftar, bacaSembunyi('w', s)).map((b) => b.id), [1, 2, 3])
})

test('data rusak atau penyimpanan penuh tidak membuat aplikasi gagal', () => {
  const rusak = { getItem: () => '{bukan json', setItem: () => {} }
  assert.deepEqual(bacaSembunyi('w', rusak), [])
  const penuh = {
    getItem: () => null,
    setItem: () => {
      throw new Error('penuh')
    },
  }
  assert.doesNotThrow(() => sembunyikan('w', [1], penuh))
})

test('merek tersembunyi disimpan per barang', () => {
  const s = simpanan()
  sembunyikanMerek('w', 7, 'M-gulaku', s)
  assert.deepEqual(bacaMerekSembunyi('w', 7, s), ['M-gulaku'])
  assert.deepEqual(bacaMerekSembunyi('w', 8, s), [])
  tampilkanMerekLagi('w', 7, 'M-gulaku', s)
  assert.deepEqual(bacaMerekSembunyi('w', 7, s), [])
})
