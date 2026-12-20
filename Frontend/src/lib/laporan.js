import { uangHari } from './analisa7.js'
import { terkonfirmasi } from './minggu.js'
import { dariTersimpan, jamPendek, nilaiItem } from './transaksiAturan.js'

export const KOLOM = ['Tanggal', 'Jam dicatat', 'Barang', 'Jenis', 'Jumlah', 'Satuan', 'Harga satuan', 'Total']

export function barisLaporan(hari, barang) {
  return hari.flatMap(({ tanggal, baris }) =>
    terkonfirmasi(baris)
      .toSorted((a, b) => a.waktu.localeCompare(b.waktu))
      .map((b) => {
        const total = nilaiItem(dariTersimpan(b), [])
        return {
          id: b.id,
          tanggal,
          jam: jamPendek(b.waktu),
          barang: b.barang_nama ?? 'Tidak Diketahui',
          jenis: b.jenis === 'masuk' ? 'Masuk' : 'Keluar',
          jumlah: b.jumlah,
          satuan: b.satuan ?? barang.find((x) => x.id === b.barang_id)?.satuan ?? '',
          harga: total === null ? null : b.hargaSatuan,
          total,
        }
      }),
  )
}

export const uangLaporan = (hari) => uangHari(hari.flatMap((h) => terkonfirmasi(h.baris)))

const sel = (value, lain) => (value === null || value === '' ? null : { value, type: typeof value === 'number' ? Number : String, ...lain })

export function susunSel(hari, barang) {
  const uang = uangLaporan(hari)
  const isi = barisLaporan(hari, barang).map((b) => [b.tanggal, b.jam, b.barang, b.jenis, b.jumlah, b.satuan, b.harga, b.total].map((v) => sel(v)))
  const ringkas = [
    ['Total pembelian', uang.pembelian],
    ['Total penjualan', uang.penjualan],
    ['Keuntungan', uang.keuntungan],
    ...(uang.tanpaHargaBeli ? [['Catatan', 'Harga beli belum diisi untuk sebagian barang']] : []),
  ]
  return [KOLOM.map((k) => sel(k, { fontWeight: 'bold' })), ...isi, [], ...ringkas.map(([label, nilai]) => [sel(label, { fontWeight: 'bold' }), sel(nilai)])]
}

export function namaBerkas(jenis, hari) {
  const awal = hari[0].tanggal
  const akhir = hari.at(-1).tanggal
  if (jenis === 'mingguan') return `sowara-mingguan-${awal}_${akhir}`
  return jenis === 'analisa' ? `sowara-analisa-7-hari-${akhir}` : `sowara-harian-${akhir}`
}
