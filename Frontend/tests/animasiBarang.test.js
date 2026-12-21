import test from 'node:test'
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

const { bolehGerak, nilaiAntara } = await import('../src/lib/gerak.js')
const { JEDA_GESER_MS, gayaCincin, jedaGeser, modeUmpanTekan } = await import('../src/lib/umpanTekan.js')
const { LONG_PRESS_MS } = await import('../src/lib/tekanLama.js')

test('cincin tekan lama hanya saat gerak diizinkan', () => {
  assert.equal(modeUmpanTekan(true), 'cincin')
  assert.equal(modeUmpanTekan(false), 'statis')
  kurangi = true
  assert.equal(modeUmpanTekan(bolehGerak()), 'statis')
  kurangi = false
  assert.equal(modeUmpanTekan(bolehGerak()), 'cincin')
  atribut.add('data-ringan')
  assert.equal(modeUmpanTekan(bolehGerak()), 'statis')
  atribut.delete('data-ringan')
})

test('durasi cincin sama dengan LONG_PRESS_MS', () => {
  assert.deepEqual(gayaCincin(), { '--durasi': `${LONG_PRESS_MS}ms` })
  assert.deepEqual(gayaCincin(500), { '--durasi': '500ms' })
})

test('jeda geser tombol Pilih naik per indeks dan tidak negatif', () => {
  assert.equal(jedaGeser(0), 0)
  assert.equal(jedaGeser(2), 2 * JEDA_GESER_MS)
  assert.equal(jedaGeser(-1), 0)
})

test('angka bergulir naik monoton dari 0 ke nilai akhir', () => {
  const langkah = [0, 0.25, 0.5, 0.75, 1].map((t) => nilaiAntara(0, 120, t))
  assert.equal(langkah[0], 0)
  assert.equal(langkah.at(-1), 120)
  for (let i = 1; i < langkah.length; i += 1) assert.ok(langkah[i] >= langkah[i - 1])
  assert.ok(langkah.every(Number.isInteger))
})

test('angka bergulir mempertahankan desimal dan berhenti tepat di akhir', () => {
  assert.equal(nilaiAntara(0, 2.5, 1), 2.5)
  assert.equal(nilaiAntara(0, 2.5, 1.4), 2.5)
  const tengah = nilaiAntara(0, 2.5, 0.5)
  assert.ok(tengah > 0 && tengah < 2.5)
  assert.equal(nilaiAntara(40, 40, 0.3), 40)
})
