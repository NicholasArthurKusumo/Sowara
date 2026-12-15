import { useState } from 'react'
import Ikon from '../ui/Ikon.jsx'
import Tag from '../ui/Tag.jsx'
import Tombol from '../ui/Tombol.jsx'
import KartuBarang from '../KartuBarang.jsx'
import { formatAngka, formatJam, formatRupiah } from '../../lib/format.js'
import { cocokkan } from '../../services/pencocokan.js'
import { KATALOG } from '../../services/katalog.js'

const KATA_JENIS = { terjual: 'Terjual', masuk: 'Masuk', habis: 'Stok habis', ubah_jumlah: 'Ubah jumlah' }

function kapital(teks) {
  return teks ? teks.charAt(0).toUpperCase() + teks.slice(1) : ''
}

export default function BarisAntrean({
  catatan,
  barang,
  daftarBarang,
  ragu,
  alasan,
  onKonfirmasi,
  onUbah,
  onHapus,
  onPilihKandidat,
  onTambahKeDaftar,
}) {
  const [pilihan, setPilihan] = useState(null)
  const [tidakAda, setTidakAda] = useState(false)
  const nama = barang ? barang.nama : kapital(catatan.namaUcapan)
  const satuan = catatan.satuan || barang?.satuan || ''
  const ambigu = !barang && catatan.kandidatIds.length > 1
  const tidakKetemu = !barang && !ambigu
  const kandidat = catatan.kandidatIds
    .map((id) => daftarBarang.find((b) => b.id === id))
    .filter(Boolean)

  const rincian =
    catatan.jenis === 'habis'
      ? 'Stok habis'
      : `${KATA_JENIS[catatan.jenis]} ${catatan.jumlah == null ? '' : formatAngka(catatan.jumlah)} ${satuan}`.replace(/\s+/g, ' ').trim()
  const harga =
    catatan.jenis === 'terjual' && barang && catatan.jumlah != null
      ? formatRupiah(catatan.jumlah * barang.harga)
      : null

  function tambahKeDaftar() {
    const cocok = cocokkan(
      catatan.namaUcapan,
      KATALOG.map((k) => ({ id: k.produkId, nama: k.nama })),
    )
    if (cocok.status === 'tidak') {
      setTidakAda(true)
      return
    }
    setTidakAda(false)
    onTambahKeDaftar(catatan, cocok.status === 'satu' ? cocok.ids : [])
  }

  return (
    <li className={ragu ? 'baris padat baris-ragu' : 'baris padat'}>
      <div className="baris-kepala">
        <Ikon nama={ragu ? 'peringatan' : 'jam'} className={ragu ? 'baris-ikon-ragu' : 'baris-ikon'} />
        <p className="baris-nama">{nama}</p>
        {ragu ? <Tag nada="emas">Ragu</Tag> : null}
        <span className="baris-jam angka">{formatJam(catatan.dibuat)}</span>
      </div>
      <div className="baris-rincian">
        <span>{rincian}</span>
        {harga ? <span className="angka">{harga}</span> : null}
      </div>
      {ragu && alasan ? <p className="baris-alasan">{alasan}</p> : null}

      {tidakKetemu ? (
        <div className="blok">
          <p className="blok-judul">Barang ini belum ada di daftarmu</p>
          <p className="blok-isi">
            Pilih satu: tambahkan ke daftar barang, atau pakai barang lain yang sudah ada. Catatan tetap menunggu dan belum tersimpan.
          </p>
          {tidakAda ? (
            <p className="blok-isi blok-catatan" role="status">
              Barang ini belum ada di katalog Sowara.
            </p>
          ) : null}
          <div className="blok-tombol">
            <Tombol varian="primer" onClick={tambahKeDaftar}>
              Tambah ke daftar barang
            </Tombol>
            <Tombol onClick={onUbah}>Pilih barang lain</Tombol>
            <Tombol onClick={onHapus}>Hapus catatan</Tombol>
          </div>
        </div>
      ) : null}

      {ambigu ? (
        <div className="blok">
          <p className="blok-judul">{kapital(catatan.namaUcapan)} yang mana?</p>
          <div className="daftar-kartu" role="group" aria-label={`${kapital(catatan.namaUcapan)} yang mana?`}>
            {kandidat.map((b) => (
              <KartuBarang
                key={b.id}
                barang={b}
                terpilih={pilihan === b.id}
                onPilih={setPilihan}
              />
            ))}
          </div>
          <Tombol
            varian="primer"
            disabled={!pilihan}
            onClick={() => onPilihKandidat(catatan.id, pilihan)}
          >
            Pakai pilihan ini
          </Tombol>
        </div>
      ) : null}

      {tidakKetemu ? null : (
        <div className="kelompok-tombol baris-tombol">
          <Tombol onClick={onKonfirmasi}>Konfirmasi</Tombol>
          <Tombol onClick={onUbah}>Ubah</Tombol>
          <Tombol onClick={onHapus}>Hapus</Tombol>
        </div>
      )}
    </li>
  )
}
