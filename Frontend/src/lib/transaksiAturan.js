import { buatId, formatRupiah } from './format.js'

const JENIS = { terjual: 'Barang Keluar', masuk: 'Barang Masuk' }
const GESER_WIB = 7 * 60 * 60 * 1000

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

export const yakinItem = (item) =>
  Boolean(item.barangId && jenisDipilih(item.jenis) && item.jumlah !== null && !item.perluKonfirmasi)

export const bisaDikirim = (item) => Boolean(jenisDipilih(item.jenis) && item.barangId)

export const badanAntrean = (item) => ({
  barang: item.barangNama ?? item.barangMentah ?? null,
  jumlah: item.jumlah,
  satuan: item.satuanBawaan ? null : item.satuan || null,
  jenis: item.jenis,
  bonus: item.bonus ?? 0,
  target: item.target || null,
  catatan: item.perluKonfirmasi ? (item.alasan || 'perlu konfirmasi').slice(0, 500) : '',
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
  alasanServer: baris.alasan,
})

export function nilaiItem(item, daftar) {
  const jenis = jenisDipilih(item.jenis)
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
    const barang = daftar.find((b) => b.id === item.barangId)
    if (item.jenis === 'masuk' && barang && (barang.hargaBeli ?? null) === null) {
      hasil.tanpaHargaBeli = true
    }
    if (nilai === null) continue
    const sisi = item.jenis === 'masuk' ? 'masuk' : 'keluar'
    hasil[sisi] = (hasil[sisi] ?? 0) + Math.abs(nilai)
  }
  return hasil
}

export function teksUang({ masuk, keluar, tanpaHargaBeli }) {
  const bagian = []
  if (masuk !== null) bagian.push(`- ${formatRupiah(masuk)}`)
  if (keluar !== null) bagian.push(`+ ${formatRupiah(keluar)}`)
  if (bagian.length) return bagian.join(' / ')
  return tanpaHargaBeli ? 'Harga beli belum diisi' : 'Belum bisa dihitung'
}

export function alasanKonfirmasi(items) {
  if (!items.length) return 'Belum ada barang untuk dikonfirmasi.'
  if (items.some((i) => !jenisDipilih(i.jenis))) return 'Pilih jenis dulu untuk semua barang.'
  if (items.some((i) => !i.barangId)) return 'Pilih barang dulu untuk yang belum dikenali.'
  if (items.some((i) => i.jumlah === null)) return 'Jumlah barang belum disebut.'
  return items.find((i) => i.alasanServer)?.alasanServer ?? null
}

export function susunAntrean(baris, draf, kelompok, daftar) {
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
    g.items.push(dariBaris(b))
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
        yakin: !g.adaDraf && g.items.every(yakinItem),
        alasan: alasanKonfirmasi(g.items),
        uang: ringkasUang(g.items, daftar),
      }
    })
    .sort((a, b) => Date.parse(b.waktu) - Date.parse(a.waktu))
}
