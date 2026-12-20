export function buatPenunda(kirim, jeda = 500, saatGagal = () => {}) {
  const tertunda = new Map()
  const berjalan = new Map()

  function lepas(kunci) {
    const antre = tertunda.get(kunci)
    if (!antre) return berjalan.get(kunci) ?? Promise.resolve()
    clearTimeout(antre.jam)
    tertunda.delete(kunci)
    const sebelum = berjalan.get(kunci) ?? Promise.resolve()
    const janji = sebelum.catch(() => {}).then(() => kirim(kunci, antre.bagian))
    berjalan.set(kunci, janji)
    const beres = () => {
      if (berjalan.get(kunci) === janji) berjalan.delete(kunci)
    }
    janji.then(beres, beres)
    return janji
  }

  function jadwal(kunci, bagian) {
    const lama = tertunda.get(kunci)
    clearTimeout(lama?.jam)
    tertunda.set(kunci, {
      bagian: { ...lama?.bagian, ...bagian },
      jam: setTimeout(() => lepas(kunci).catch(saatGagal), jeda),
    })
  }

  function batal(kunci) {
    clearTimeout(tertunda.get(kunci)?.jam)
    tertunda.delete(kunci)
  }

  async function tuntaskan() {
    const kunci = new Set([...tertunda.keys(), ...berjalan.keys()])
    await Promise.all([...kunci].map(lepas))
  }

  return { jadwal, batal, tuntaskan }
}
