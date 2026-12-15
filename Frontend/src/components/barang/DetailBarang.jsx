import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Tag from '../ui/Tag.jsx'
import Pita from '../ui/Pita.jsx'
import DialogAturBarang from '../DialogAturBarang.jsx'
import { cariKatalog } from '../../services/katalog.js'
import { hapusDariDaftar, ubahBarang } from '../../services/barang.js'
import { tampilkan } from '../../store/notifikasi.js'
import {
  formatAngka,
  formatJam,
  formatRupiah,
  formatTanggal,
  namaKategori,
} from '../../lib/format.js'

const HARI_MS = 24 * 60 * 60 * 1000
const BATAS_BARIS = 10

function Foto({ barang }) {
  const [gagal, setGagal] = useState(false)
  return (
    <div className="detail-foto">
      {barang.foto && !gagal ? (
        <img src={barang.foto} alt="" onError={() => setGagal(true)} />
      ) : (
        <span className="kartu-label" aria-hidden="true">
          {barang.nama}
        </span>
      )}
    </div>
  )
}

export default function DetailBarang({ barang, penjualan, onTutup }) {
  const [semua, setSemua] = useState(false)
  const [atur, setAtur] = useState(false)
  const [konfirmasiHapus, setKonfirmasiHapus] = useState(false)
  const katalog = cariKatalog(barang.id)
  const habis = barang.stok <= 0

  const riwayat = penjualan
    .filter((p) => p.barangId === barang.id)
    .sort((a, b) => b.waktu - a.waktu)
  const batas = Date.now() - 30 * HARI_MS
  const terjual = riwayat.filter((p) => p.waktu >= batas).reduce((n, p) => n + p.jumlah, 0)
  const baris = semua ? riwayat : riwayat.slice(0, BATAS_BARIS)

  const merek = katalog ? katalog.merek : []
  const deskripsi = katalog
    ? `${barang.nama} termasuk kategori ${katalog.kategori.replace(/_/g, ' ')}. Dijual per ${barang.satuan}.${
        merek.length
          ? ` Merek yang dikenali Sowara: ${merek.slice(0, 5).join(', ')}${merek.length > 5 ? ' dan lainnya' : ''}.`
          : ''
      }`
    : null

  return (
    <>
      <Dialog terbuka onTutup={onTutup} judul={barang.nama} kelas="dialog-samping">
        <Foto barang={barang} />
        <p className={habis ? 'detail-stok detail-habis angka' : 'detail-stok angka'}>
          {habis ? 'Stok habis' : `Stok ${formatAngka(barang.stok)} ${barang.satuan}`}
        </p>
        <p className="angka">
          Harga {formatRupiah(barang.harga)} per {barang.satuan}
        </p>
        {barang.harga <= 0 ? <Tag>Harga belum diisi</Tag> : null}

        {deskripsi ? (
          <section className="detail-bagian">
            <h3>Deskripsi</h3>
            <p>{deskripsi}</p>
          </section>
        ) : null}

        {katalog ? (
          <section className="detail-bagian">
            <h3>Tag</h3>
            <div className="detail-tag">
              <Tag nada="emas">{namaKategori(katalog.kategori)}</Tag>
              {merek.slice(0, 6).map((m) => (
                <Tag key={m}>{m}</Tag>
              ))}
            </div>
          </section>
        ) : null}

        <section className="detail-bagian">
          <h3>Penjualan barang ini</h3>
          {riwayat.length === 0 ? (
            <p className="detail-kosong">Belum ada penjualan untuk barang ini.</p>
          ) : (
            <>
              <p className="angka">
                Terjual {formatAngka(terjual)} {barang.satuan} dalam 30 hari terakhir.
              </p>
              <ul className="detail-riwayat">
                {baris.map((p) => (
                  <li key={p.id} className="detail-baris padat">
                    <span className="angka">
                      {formatTanggal(p.waktu, false)} {formatJam(p.waktu)}
                    </span>
                    <span className="angka">
                      {formatAngka(p.jumlah)} {p.satuan}
                    </span>
                    <span className="angka detail-harga">{formatRupiah(p.jumlah * p.hargaSatuan)}</span>
                  </li>
                ))}
              </ul>
              {riwayat.length > BATAS_BARIS && !semua ? (
                <Tombol varian="teks" onClick={() => setSemua(true)}>
                  Lihat semua
                </Tombol>
              ) : null}
            </>
          )}
        </section>

        <div className="detail-aksi">
          <Tombol onClick={() => setAtur(true)}>Atur satuan dan harga</Tombol>
          {konfirmasiHapus ? (
            <Pita
              nada="emas"
              ikon="peringatan"
              aksi={
                <div className="kelompok-tombol">
                  <Tombol
                    varian="primer"
                    onClick={() => {
                      hapusDariDaftar([barang.id])
                      tampilkan({ ikon: 'hapus', nada: 'netral', judul: `${barang.nama} sudah dihapus dari daftar.`, durasi: 5000 })
                      onTutup()
                    }}
                  >
                    Ya, hapus
                  </Tombol>
                  <Tombol onClick={() => setKonfirmasiHapus(false)}>Batal</Tombol>
                </div>
              }
            >
              {`Hapus ${barang.nama}? Catatan penjualan lama tetap tersimpan.`}
            </Pita>
          ) : (
            <Tombol varian="teks" onClick={() => setKonfirmasiHapus(true)}>
              Hapus barang
            </Tombol>
          )}
          <Tombol varian="teks" onClick={onTutup}>
            Tutup
          </Tombol>
        </div>
      </Dialog>
      <DialogAturBarang
        terbuka={atur}
        mode="kelola"
        onTutup={() => setAtur(false)}
        awal={barang}
        onSimpan={(data) => {
          ubahBarang(barang.id, data)
          setAtur(false)
        }}
      />
    </>
  )
}
