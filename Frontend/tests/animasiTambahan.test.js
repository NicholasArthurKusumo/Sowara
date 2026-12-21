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

const { bolehGerak } = await import('../src/lib/gerak.js')
const { DURASI_KELUAR_KARTU, DURASI_SOROT_MEREK, jadwalHapus, perluMorf, perluSorot, selisihPosisi } = await import('../src/lib/animasiBarang.js')

test('jadwal hapus instan saat gerak dimatikan', () => {
  assert.deepEqual(jadwalHapus(false), { animasi: false, keluar: 0, tata: 0 })
  const jalan = jadwalHapus(true)
  assert.equal(jalan.animasi, true)
  assert.equal(jalan.keluar, DURASI_KELUAR_KARTU)
  assert.ok(jalan.tata > 0)
})

test('gerak mengikuti reduced motion dan mode ringan', () => {
  assert.equal(jadwalHapus(bolehGerak()).animasi, true)
  kurangi = true
  assert.equal(jadwalHapus(bolehGerak()).animasi, false)
  kurangi = false
  atribut.add('data-ringan')
  assert.equal(jadwalHapus(bolehGerak()).animasi, false)
  atribut.delete('data-ringan')
})

test('selisih posisi hanya untuk kartu yang bergeser', () => {
  const sebelum = { 1: { x: 0, y: 0 }, 2: { x: 200, y: 0 }, 3: { x: 400, y: 0 } }
  const sesudah = { 1: { x: 0, y: 0 }, 3: { x: 200, y: 0 }, 4: { x: 10, y: 10 } }
  assert.deepEqual(selisihPosisi(sebelum, sesudah), [{ id: '3', dx: 200, dy: 0 }])
  assert.deepEqual(selisihPosisi({}, sesudah), [])
})

test('morf status hanya saat varian berubah dan gerak diizinkan', () => {
  assert.equal(perluMorf({ sebelum: 2, sesudah: 3, boleh: true }), true)
  assert.equal(perluMorf({ sebelum: 3, sesudah: 3, boleh: true }), false)
  assert.equal(perluMorf({ sebelum: 2, sesudah: 5, boleh: false }), false)
  assert.equal(perluMorf({ sebelum: null, sesudah: 2, boleh: true }), false)
})

test('baris merek disorot hanya jika nilainya berubah dan tidak dihapus', () => {
  assert.equal(perluSorot({ perubahan: [{ merek_id: 'a', stok: 3 }], hapus: false }), true)
  assert.equal(perluSorot({ perubahan: [], hapus: false }), false)
  assert.equal(perluSorot({ perubahan: [{ merek_id: 'a', stok: 3 }], hapus: true }), false)
  assert.ok(DURASI_SOROT_MEREK >= 900 && DURASI_SOROT_MEREK <= 1100)
})
