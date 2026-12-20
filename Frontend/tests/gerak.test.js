import { test } from 'node:test'
import assert from 'node:assert/strict'

const atribut = new Set()
let kurangi = false
globalThis.document = {
  documentElement: {
    hasAttribute: (n) => atribut.has(n),
    setAttribute: (n) => atribut.add(n),
    removeAttribute: (n) => atribut.delete(n),
  },
}
globalThis.window = { matchMedia: () => ({ matches: kurangi }), location: { search: '' } }

const { bolehGerak, terapkanGerak, nilaiAntara, indeksStagger, STAGGER } = await import('../src/lib/gerak.js')
const { dipaksaUrl, tentukanRingan } = await import('../src/lib/ringan.js')
const { formatRupiah } = await import('../src/lib/format.js')

test('gerak mati untuk reduced motion atau mode ringan', () => {
  assert.equal(bolehGerak(), true)
  terapkanGerak()
  assert.equal(atribut.has('data-animasi'), true)
  kurangi = true
  terapkanGerak()
  assert.equal(bolehGerak(), false)
  assert.equal(atribut.has('data-animasi'), false)
  kurangi = false
  atribut.add('data-ringan')
  terapkanGerak()
  assert.equal(bolehGerak(), false)
  assert.equal(atribut.has('data-animasi'), false)
  atribut.delete('data-ringan')
})

test('?ringan=1 memaksa mode ringan', () => {
  window.location.search = '?ringan=1'
  assert.equal(tentukanRingan({ efek: 'penuh', paksa: dipaksaUrl(), otomatis: false }), true)
  window.location.search = ''
  assert.equal(dipaksaUrl(), false)
})

test('angka bergulir selalu berakhir tepat di nilai masukan', () => {
  for (const [dari, ke] of [[0, 4500], [9000, 0], [0, 0.25], [1, 1000000], [500, 500]]) {
    assert.equal(nilaiAntara(dari, ke, 1), ke)
    assert.equal(nilaiAntara(dari, ke, 1.7), ke)
    assert.equal(formatRupiah(nilaiAntara(dari, ke, 1)), formatRupiah(ke))
  }
  assert.equal(nilaiAntara(0, 4500, 0), 0)
  assert.equal(Number.isInteger(nilaiAntara(0, 4500, 0.37)), true)
})

test('stagger: paling banyak 12 anak, langkah <= 60 ms, total di bawah 500 ms', () => {
  assert.equal(STAGGER.maksElemen, 12)
  assert.ok(STAGGER.jeda <= 60)
  assert.ok(indeksStagger(99) * STAGGER.jeda + STAGGER.durasi < 500)
  assert.equal(indeksStagger(11), 11)
})
