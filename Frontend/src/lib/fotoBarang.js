import { KATALOG } from '../services/katalog.js'

export const SEMUA_FOTO = [
  'air-galon',
  'air-mineral',
  'antiseptik',
  'balsem',
  'baterai',
  'beras',
  'biskuit',
  'bubur-bayi',
  'bumbu-instan',
  'cokelat',
  'deterjen',
  'garam',
  'gas-lpg',
  'gula-pasir',
  'kecap',
  'keripik',
  'kerupuk',
  'kopi-sachet',
  'korek-api',
  'kornet',
  'lampu',
  'mie-instan',
  'minuman-ringan',
  'minuman-sachet',
  'minyak-goreng',
  'minyak-kayu-putih',
  'obat-batuk',
  'obat-maag',
  'obat-masuk-angin',
  'obat-nyamuk',
  'obat-sakit-kepala',
  'pasta-gigi',
  'pelembut-pakaian',
  'pembalut',
  'pembersih-lantai',
  'penyedap-rasa',
  'permen',
  'pewangi-ruangan',
  'plester',
  'popok-bayi',
  'rokok',
  'sabun-cuci-piring',
  'sabun-mandi',
  'sambal',
  'sarden',
  'saus-tomat',
  'shampo',
  'sikat-gigi',
  'susu',
  'teh',
  'teh-botol',
  'telur-ayam-kampung',
  'telur-ayam-ras',
  'telur-bebek',
  'tepung-terigu',
  'wafer',
]

const NAMA_LAIN = {
  'indomie goreng': 'mie-instan',
  'indomie soto': 'mie-instan',
  'aqua 600ml': 'air-mineral',
  'kapal api': 'kopi-sachet',
  telur: 'telur-ayam-ras',
}

const ADA = new Set(SEMUA_FOTO)
const jadiSlug = (teks) => teks.trim().toLowerCase().replace(/\s+/g, '-')

function slugKatalog(nama) {
  const produk = KATALOG.find((p) => [p.nama, ...(p.alias ?? [])].some((n) => n.toLowerCase() === nama))
  return produk ? decodeURIComponent(produk.foto).split('/').pop().replace(/\.\w+$/, '') : null
}

export function fotoBarang(nama) {
  const dicari = nama?.trim().toLowerCase()
  if (!dicari) return null
  const slug = [NAMA_LAIN[dicari], jadiSlug(dicari), jadiSlug(slugKatalog(dicari) ?? '')].find((s) => ADA.has(s))
  return slug ? { thumb: `/assets/barang/thumb/${slug}.webp`, header: `/assets/barang/header/${slug}.webp` } : null
}
