import { buatId, bulat3, formatRupiah } from './format.js'

const JENIS = { terjual: 'Barang Keluar', masuk: 'Barang Masuk' }
const GESER_WIB = 7 * 60 * 60 * 1000
const ALASAN_JENIS = ['jenis transaksi tidak dikenali', 'kata aksi tidak disebut']
const ALASAN_JUMLAH = 'jumlah tidak disebut'
const ALASAN_SATUAN = 'satuan tidak dikenal'
const SATUAN_PECAHAN = ['kg', 'liter', 'l']
const ALASAN_BARANG =
  /^(dicocokkan sebagian|perkiraan terdekat|lebih dari satu barang cocok|barang tidak ditemukan|nama barang tidak disebut|nama barang ambigu)/

export const waktuWib = (ms = Date.now()) =>
  new Date(ms + GESER_WIB).toISOString().replace('Z', '+07:00')

export const tanggalWib = (ms) => waktuWib(ms).slice(0, 10)

export const tanggalPanjang = (waktu) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${waktu.slice(0, 10)}T00:00:00Z`))

export const jamPendek = (waktu) => waktu.slice(11, 16).replace(':', '.')

export const jenisDipilih = (jenis) => (Object.hasOwn(JENIS, jenis ?? '') ? jenis : null)

export const labelJenis = (jenis) => JENIS[jenis] ?? 'Tidak Diketahui'

export const siapkanItem = (transaksi) =>
  transaksi
    .filter((t) => t.jenis !== 'batal')
    .map((t) => ({ ...t, jenis: jenisDipilih(t.jenis), uid: buatId('item') }))

export function satuanBeda(item, daftar = []) {
  const barang = daftar.find((b) => b.id === item.barangId)
  if (!barang || item.satuanBawaan || !item.satuan) return null
  if (item.satuan.toLowerCase() === barang.satuan.toLowerCase()) return null
  if (item.id && item.alasanServer !== ALASAN_SATUAN) return null
  return barang.satuan
}

const masihBerlaku = (item) => (alasan) =>
  alasan !== '' &&
  !(jenisDipilih(item.jenis) && ALASAN_JENIS.includes(alasan)) &&
  !(item.jumlah !== null && alasan === ALASAN_JUMLAH)

function alasanCatatan(item) {
  const tanpaAlasan = item.perluKonfirmasi && !item.alasan && !item.alasanServer
  const teks = item.alasan || (tanpaAlasan ? 'perlu konfirmasi' : '')
  return teks.split(';').map((a) => a.trim()).filter(masihBerlaku(item))
}

export function alasanItem(item, daftar = []) {
  const beda = satuanBeda(item, daftar)
  const semua = [...alasanCatatan(item), ...[item.alasanServer ?? ''].filter(masihBerlaku(item))]
  return [...new Set(semua)].filter((a) => !(beda && a === ALASAN_SATUAN))
}

export const yakinItem = (item, daftar = []) =>
  Boolean(item.barangId && jenisDipilih(item.jenis) && item.jumlah !== null) &&
  !satuanBeda(item, daftar) &&
  alasanItem(item, daftar).length === 0

export const langkahJumlah = (item, satuan) => (SATUAN_PECAHAN.includes(satuan?.toLowerCase()) ? 0.25 : 1)

export function geserJumlah(jumlah, satuan, arah) {
  const baru = bulat3((jumlah ?? 0) + arah * langkahJumlah({ jumlah }, satuan))
  return baru > 0 ? baru : jumlah
}

export const namaItem = (item) => item.barangNama ?? 'Tidak Diketahui'

export const bisaDikirim = (item) => Boolean(jenisDipilih(item.jenis) && item.barangId && item.barangNama)

export function terapkanBarang(item, barang) {
  const bawaan = item.satuanBawaan || !item.satuan
  return {
    barangId: barang.id,
    barangNama: barang.nama,
    satuan: bawaan ? barang.satuan : item.satuan,
    satuanBawaan: bawaan,
    perluKonfirmasi: false,
    alasan: null,
    alasanServer: null,
  }
}

export function terapkanTanda(item, tanda) {
  if (!item.id || tanda[item.id] !== item.barangId) return item
  const sisa = (item.alasan ?? '')
    .split(';')
    .map((a) => a.trim())
    .filter((a) => a && !ALASAN_BARANG.test(a))
  const alasan = sisa.join('; ') || null
  return { ...item, alasan, perluKonfirmasi: Boolean(alasan || item.alasanServer) }
}

export const badanAntrean = (item) => ({
  barang: item.barangNama ?? null,
  jumlah: item.jumlah,
  satuan: item.satuanBawaan ? null : item.satuan || null,
  jenis: item.jenis,
  bonus: item.bonus ?? 0,
  target: item.target || null,
  catatan: item.perluKonfirmasi ? alasanCatatan(item).join('; ').slice(0, 500) : '',
})

export const dariBaris = (baris) => ({
  uid: `baris-${baris.id}`,
  id: baris.id,
  barangId: baris.barang_id,
  barangNama: baris.barang_nama,
  barangMentah: baris.barang,
  jumlah: baris.jumlah,
  satuan: baris.satuan,
  satuanBawaan: baris.satuan === null,
  jenis: jenisDipilih(baris.jenis),
  perluKonfirmasi: Boolean(baris.perlu_perhatian || baris.catatan),
  alasan: baris.catatan || null,
  alasanServer: baris.alasan,
})

export const dariTersimpan = (baris) => ({
  uid: `baris-${baris.id}`,
  id: baris.id,
  barangId: baris.barang_id,
  barangNama: baris.barang_nama,
  barangMentah: baris.barang_nama,
  jumlah: baris.jumlah,
  satuan: baris.satuan,
  satuanBawaan: baris.satuan === null,
  jenis: jenisDipilih(baris.jenis),
  perluKonfirmasi: false,
  alasan: null,
  alasanServer: null,
  total: baris.total,
  terkunci: true,
})

export function nilaiItem(item, daftar) {
  const jenis = jenisDipilih(item.jenis)
  if (item.terkunci) {
    if (!jenis || item.total === null || (jenis === 'masuk' && !item.total)) return null
    return jenis === 'masuk' ? -item.total : item.total
  }
  const barang = daftar.find((b) => b.id === item.barangId)
  if (!jenis || !barang || item.jumlah === null) return null
  const satuanLain =
    !item.satuanBawaan && item.satuan && item.satuan.toLowerCase() !== barang.satuan.toLowerCase()
  if (satuanLain) return null
  const harga = jenis === 'masuk' ? barang.hargaBeli : barang.harga
  if (harga === null || harga === undefined) return null
  const nilai = Math.round(item.jumlah * harga)
  return jenis === 'masuk' ? -nilai : nilai
}

export function ringkasUang(items, daftar) {
  const hasil = { masuk: null, keluar: null, tanpaHargaBeli: false }
  for (const item of items) {
    const nilai = nilaiItem(item, daftar)
    const beda = satuanBeda(item, daftar)
    if (beda) hasil.satuanBeda = beda
    const barang = daftar.find((b) => b.id === item.barangId)
    const tanpaHarga = item.terkunci ? !item.total : barang && (barang.hargaBeli ?? null) === null
    if (item.jenis === 'masuk' && tanpaHarga) {
      hasil.tanpaHargaBeli = true
    }
    if (nilai === null) continue
    const sisi = item.jenis === 'masuk' ? 'masuk' : 'keluar'
    hasil[sisi] = (hasil[sisi] ?? 0) + Math.abs(nilai)
  }
  return hasil
}

export function teksUang({ masuk, keluar, tanpaHargaBeli, satuanBeda: beda }) {
  const bagian = []
  if (masuk !== null) bagian.push(`- ${formatRupiah(masuk)}`)
  if (keluar !== null) bagian.push(`+ ${formatRupiah(keluar)}`)
  if (bagian.length) return bagian.join(' / ')
  if (beda) return `Satuan beda: ubah ke ${beda}`
  return tanpaHargaBeli ? 'Harga beli belum diisi' : 'Belum bisa dihitung'
}

export function alasanKonfirmasi(items, daftar = []) {
  if (!items.length) return 'Belum ada barang untuk dikonfirmasi.'
  if (items.some((i) => !jenisDipilih(i.jenis))) return 'Pilih jenis dulu untuk semua barang.'
  if (items.some((i) => !i.barangId)) return 'Pilih barang dulu untuk yang belum dikenali.'
  if (items.some((i) => i.jumlah === null)) return 'Jumlah barang belum disebut.'
  if (items.some((i) => satuanBeda(i, daftar))) return 'Samakan satuan dulu untuk barang yang satuannya beda.'
  return items.find((i) => i.alasanServer)?.alasanServer ?? null
}

export function susunAntrean(baris, draf, kelompok, daftar, tanda = {}) {
  const grup = new Map()
  const ambil = (kunci, kelompokId, waktu) => {
    if (!grup.has(kunci)) {
      grup.set(kunci, { kunci, kelompokId, waktu, ids: [], items: [], adaDraf: false })
    }
    return grup.get(kunci)
  }

  for (const b of baris) {
    const g = ambil(b.kelompokId ?? `id-${b.id}`, b.kelompokId ?? null, b.waktu)
    g.ids.push(b.id)
    g.items.push(terapkanTanda(dariBaris(b), tanda))
    if (Date.parse(b.waktu) < Date.parse(g.waktu)) g.waktu = b.waktu
  }

  for (const d of Object.values(draf)) {
    const g = ambil(d.kelompokId, d.kelompokId, d.waktu)
    g.items.push(...d.items)
    g.adaDraf = true
  }

  return [...grup.values()]
    .map((g) => {
      const nomor = kelompok.find(
        (k) => (g.kelompokId && k.kelompokId === g.kelompokId) || k.ids.some((id) => g.ids.includes(id)),
      )?.nomor
      return {
        ...g,
        nomor: nomor ?? null,
        jumlahItem: g.items.length,
        jenis: g.adaDraf
          ? ['tidak_diketahui']
          : [...new Set(g.items.map((i) => i.jenis ?? 'tidak_diketahui'))],
        yakin: !g.adaDraf && g.items.every((i) => yakinItem(i, daftar)),
        alasan: alasanKonfirmasi(g.items, daftar),
        uang: ringkasUang(g.items, daftar),
      }
    })
    .sort((a, b) => Date.parse(b.waktu) - Date.parse(a.waktu))
}
