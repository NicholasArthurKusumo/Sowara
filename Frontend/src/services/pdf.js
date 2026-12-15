import { formatAngka, formatRupiah, formatTanggal, kunciTanggal } from '../lib/format.js'

const INK = [11, 38, 28]
const SOFT = [92, 120, 106]
const BATANG = [34, 94, 70]
const PUNCAK = [196, 140, 20]
const GARIS = [200, 214, 207]
const KIRI = 16
const KANAN = 194
const LEBAR = KANAN - KIRI

function gambarGrafik(doc, kursor, { judul, data, seri, format }) {
  const tinggi = 46
  kursor.butuh(tinggi + 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...INK)
  doc.text(judul, KIRI, kursor.y)
  kursor.y += 5
  if (seri.length > 1) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    let x = KIRI
    seri.forEach((s, i) => {
      doc.setFillColor(...(i === 0 ? BATANG : SOFT))
      doc.rect(x, kursor.y - 2.5, 3, 3, 'F')
      doc.setTextColor(...INK)
      doc.text(s.nama, x + 4.5, kursor.y)
      x += 6 + doc.getTextWidth(s.nama) + 4
    })
    kursor.y += 4
  }
  const atas = kursor.y + 4
  const dasar = atas + tinggi - 12
  const isi = dasar - atas
  const maks = Math.max(0, ...data.flatMap((d) => seri.map((s) => d[s.kunci] ?? 0)))
  const grup = LEBAR / Math.max(1, data.length)
  const celah = Math.min(grup * 0.25, 2)
  const lebarBatang = (grup - celah) / seri.length
  doc.setDrawColor(...GARIS)
  doc.setLineWidth(0.2)
  doc.line(KIRI, dasar, KANAN, dasar)
  const langkah = Math.max(1, Math.ceil(12 / grup))
  data.forEach((d, i) => {
    seri.forEach((s, k) => {
      const nilai = d[s.kunci] ?? 0
      const t = maks > 0 ? (nilai / maks) * isi : 0
      const x = KIRI + i * grup + celah / 2 + k * lebarBatang
      if (t > 0) {
        doc.setFillColor(...(k === 0 && nilai === maks ? PUNCAK : k === 0 ? BATANG : SOFT))
        doc.rect(x, dasar - t, Math.max(0.4, lebarBatang - 0.3), t, 'F')
      }
      if (data.length <= 7 && seri.length === 1 && nilai > 0) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(...INK)
        doc.text(format(nilai), x + lebarBatang / 2, dasar - t - 1, { align: 'center' })
      }
    })
    if (i % langkah === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...SOFT)
      doc.text(d.label, KIRI + i * grup + grup / 2, dasar + 4.5, { align: 'center' })
    }
  })
  if (data.length > 7 && maks > 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...INK)
    doc.text(`Tertinggi ${format(maks)}`, KIRI, atas - 1)
  }
  kursor.y = dasar + 12
}

export async function bangunPdf(data) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const kursor = {
    y: 20,
    butuh(tinggi) {
      if (this.y + tinggi > 282) {
        doc.addPage()
        this.y = 20
      }
    },
  }
  const teks = (isi, { ukuran = 10, tebal = false, warna = INK, x = KIRI, rata } = {}) => {
    doc.setFont('helvetica', tebal ? 'bold' : 'normal')
    doc.setFontSize(ukuran)
    doc.setTextColor(...warna)
    doc.text(String(isi), x, kursor.y, rata ? { align: rata } : undefined)
  }

  teks('Analisa penjualan', { ukuran: 22, tebal: true })
  kursor.y += 8
  teks(data.warung || 'Warung', { ukuran: 12, tebal: true })
  kursor.y += 6
  teks(`Periode: ${data.periode}`, { warna: SOFT })
  kursor.y += 5
  teks(`Barang: ${data.namaBarang}`, { warna: SOFT })
  kursor.y += 5
  teks(`Dibuat: ${formatTanggal(data.dibuat)}`, { warna: SOFT })
  kursor.y += 10

  teks('Ringkasan', { ukuran: 13, tebal: true })
  kursor.y += 6
  const kolom = LEBAR / 3
  const ringkas = [
    ['Total penjualan', formatRupiah(data.ringkas.total)],
    ['Catatan terjual', formatAngka(data.ringkas.catatanTerjual)],
    ['Catatan masuk', formatAngka(data.ringkas.catatanMasuk)],
  ]
  ringkas.forEach(([label, nilai], i) => {
    const x = KIRI + i * kolom
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SOFT)
    doc.text(label, x, kursor.y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(...INK)
    doc.text(nilai, x, kursor.y + 6)
  })
  kursor.y += 16

  teks('Penjualan per hari', { ukuran: 13, tebal: true })
  kursor.y += 6
  const kepalaTabel = () => {
    doc.setFillColor(228, 238, 232)
    doc.rect(KIRI, kursor.y - 4.5, LEBAR, 6.5, 'F')
    teks('Tanggal', { ukuran: 9, tebal: true })
    teks('Terjual', { ukuran: 9, tebal: true, x: 120, rata: 'right' })
    teks('Penjualan', { ukuran: 9, tebal: true, x: KANAN - 2, rata: 'right' })
    kursor.y += 6.5
  }
  kepalaTabel()
  for (const b of data.harian) {
    if (kursor.y > 276) {
      doc.addPage()
      kursor.y = 20
      kepalaTabel()
    }
    teks(formatTanggal(b.mulai), { ukuran: 9 })
    teks(`${formatAngka(b.terjual)}${data.semua ? '' : ` ${data.satuan}`}`, { ukuran: 9, x: 120, rata: 'right' })
    teks(formatRupiah(b.rupiah), { ukuran: 9, x: KANAN - 2, rata: 'right' })
    doc.setDrawColor(...GARIS)
    doc.setLineWidth(0.15)
    doc.line(KIRI, kursor.y + 1.6, KANAN, kursor.y + 1.6)
    kursor.y += 5.6
  }
  kursor.y += 8

  gambarGrafik(doc, kursor, {
    judul: 'Penjualan per hari',
    data: data.harian.map((b) => ({ label: b.label, rupiah: b.rupiah })),
    seri: [{ kunci: 'rupiah', nama: 'Penjualan' }],
    format: formatRupiah,
  })
  gambarGrafik(doc, kursor, {
    judul: 'Terjual dan masuk',
    data: data.harian,
    seri: [
      { kunci: 'terjual', nama: 'Terjual' },
      { kunci: 'masuk', nama: 'Masuk' },
    ],
    format: formatAngka,
  })
  if (data.perkiraan && data.perkiraan.cukup) {
    gambarGrafik(doc, kursor, {
      judul: 'Perkiraan 7 hari ke depan',
      data: data.perkiraan.hari,
      seri: [{ kunci: 'nilai', nama: 'Perkiraan terjual' }],
      format: formatAngka,
    })
    if (data.perkiraan.hariHabis !== null) {
      kursor.butuh(8)
      teks(`Stok ${data.perkiraan.nama} diperkirakan habis dalam ${data.perkiraan.hariHabis} hari.`, { ukuran: 10 })
      kursor.y += 6
    }
    kursor.butuh(8)
    teks('Perkiraan dari rata-rata penjualan 7 hari terakhir. Ini hanya perkiraan.', { ukuran: 9, warna: SOFT })
    kursor.y += 8
  } else {
    kursor.butuh(14)
    teks('Perkiraan 7 hari ke depan', { ukuran: 11, tebal: true })
    kursor.y += 6
    teks(
      data.perkiraan
        ? 'Data belum cukup. Perkiraan muncul setelah barang ini terjual di minimal 3 hari berbeda.'
        : 'Pilih satu barang untuk melihat perkiraan.',
      { ukuran: 9, warna: SOFT },
    )
    kursor.y += 8
  }

  kursor.butuh(20)
  teks('Perkiraan tersimpan', { ukuran: 13, tebal: true })
  kursor.y += 6
  if (data.tersimpan.length === 0) {
    teks('Belum ada perkiraan tersimpan.', { ukuran: 9, warna: SOFT })
    kursor.y += 6
  }
  for (const t of data.tersimpan) {
    kursor.butuh(7)
    teks(formatTanggal(t.dibuat), { ukuran: 9 })
    teks(t.nama, { ukuran: 9, x: 78 })
    teks(t.hariHabis === null ? '-' : `Habis dalam ${t.hariHabis} hari`, { ukuran: 9, x: KANAN - 2, rata: 'right' })
    kursor.y += 5.6
  }
  return doc
}

export function namaBerkasPdf(waktu = Date.now()) {
  return `analisa-sowara-${kunciTanggal(waktu)}.pdf`
}

export async function eksporPdf(data) {
  const doc = await bangunPdf(data)
  doc.save(namaBerkasPdf(data.dibuat))
}
