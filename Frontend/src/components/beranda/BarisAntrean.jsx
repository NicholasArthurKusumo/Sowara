import { useState } from 'react'
import Ikon from '../ui/Ikon.jsx'
import Tag from '../ui/Tag.jsx'
import Tombol from '../ui/Tombol.jsx'
import KartuBarang from '../KartuBarang.jsx'
import { formatAngka, formatJam, formatRupiah } from '../../lib/format.js'
import { stokMerekStore } from '../../store/index.js'
import { useStore } from '../../store/buatStore.js'
import { aturTambahMerek } from '../../services/antrean.js'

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
  const stokMerek = useStore(stokMerekStore)
  const nama = barang ? barang.label : kapital(catatan.namaUcapan)
  const satuan = catatan.satuan || barang?.satuan || ''
  const tipe = barang ? 'pasti' : (catatan.tipe ?? 'tidak_ada')
  const ambigu = tipe === 'pilih_kandidat'
  const tidakKetemu = tipe === 'belum_dijual' || tipe === 'tidak_ada'
  const kandidat = catatan.kandidatIds
    .map((id) => daftarBarang.find((b) => b.id === id))
    .filter(Boolean)

  const merekBelumAda =
    Boolean(barang && catatan.merekId && catatan.jenis !== 'habis') &&
    !stokMerek.some((r) => r.barangId === barang.id && r.merekId === catatan.merekId)

  const judulKandidat =
    catatan.kandidatIds.length > 1 ? `${kapital(catatan.namaUcapan)} yang mana?` : 'Pakai barang ini?'

  const rincian =
    catatan.jenis === 'habis'
      ? 'Stok habis'
      : `${KATA_JENIS[catatan.jenis]} ${catatan.jumlah == null ? '' : formatAngka(catatan.jumlah)} ${satuan}`.replace(/\s+/g, ' ').trim()
  const harga =
    catatan.jenis === 'terjual' && barang && catatan.jumlah != null
      ? formatRupiah(catatan.jumlah * barang.harga)
      : null

  function tambahKeDaftar() {
    const produk = catatan.produkId ? [catatan.produkId] : (catatan.produkKandidat ?? [])
    if (produk.length === 0) {
      setTidakAda(true)
      return
    }
    setTidakAda(false)
    onTambahKeDaftar(catatan, produk)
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
      {catatan.merekNama || catatan.rasa ? (
        <p className="baris-rasa">{[catatan.merekNama, catatan.rasa].filter(Boolean).join(' ')}</p>
      ) : null}
      {merekBelumAda ? (
        <div className="blok-merek">
          <p className="baris-rasa">{`Merek ${catatan.merekNama} belum ada di stok merek`}</p>
          <div className="kelompok-tombol">
            <button
              type="button"
              className="tombol tombol-sekunder"
              aria-pressed={Boolean(catatan.tambahMerek)}
              onClick={() => aturTambahMerek(catatan.id, true)}
            >
              Tambahkan ke stok merek
            </button>
            <button
              type="button"
              className="tombol tombol-sekunder"
              aria-pressed={!catatan.tambahMerek}
              onClick={() => aturTambahMerek(catatan.id, false)}
            >
              Total saja
            </button>
          </div>
        </div>
      ) : null}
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
          <p className="blok-judul">{judulKandidat}</p>
          <div className="daftar-kartu" role="group" aria-label={judulKandidat}>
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
