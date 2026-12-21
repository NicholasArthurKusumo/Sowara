import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Tag from '../ui/Tag.jsx'
import DialogUbahHarga from './DialogUbahHarga.jsx'
import { DESKRIPSI } from '../../services/deskripsi.js'
import { stokTanpaMerek } from '../../lib/barangApi.js'
import { formatAngka, formatRupiah, namaKategori } from '../../lib/format.js'

const ALASAN_KOREKSI = 'Koreksi stok belum tersedia di sini. Stok berubah lewat transaksi yang dikonfirmasi.'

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

export default function DetailBarang({ barang, onUbahHarga, onTutup }) {
  const [ubah, setUbah] = useState(false)
  const katalog = barang.katalog
  const habis = barang.stok <= 0
  const sisa = stokTanpaMerek(barang)
  const merek = katalog ? katalog.merek.map((m) => m.nama) : []
  const deskripsi =
    (barang.produkId ? DESKRIPSI[barang.produkId] : null) ??
    (katalog
      ? `${barang.nama} termasuk kategori ${katalog.kategori.map(namaKategori).join(', ')}. Dijual per ${barang.satuan}.${
          merek.length
            ? ` Merek yang dikenali Sowara: ${merek.slice(0, 5).join(', ')}${merek.length > 5 ? ' dan lainnya' : ''}.`
            : ''
        }`
      : null)

  return (
    <>
      <Dialog terbuka onTutup={onTutup} judul={barang.label} kelas="dialog-samping">
        <Foto barang={barang} />
        <p className={habis ? 'detail-stok detail-habis angka' : 'detail-stok angka'}>
          {habis ? 'Stok habis' : `Total stok ${formatAngka(barang.stok)} ${barang.satuan}`}
        </p>
        <p className="angka">
          Harga {formatRupiah(barang.harga)} per {barang.satuan}
        </p>
        {barang.harga <= 0 ? <Tag>Harga belum diisi</Tag> : null}
        {barang.hargaBeli === null ? (
          <Tag>Harga beli belum diisi</Tag>
        ) : (
          <p className="angka">
            Harga beli {formatRupiah(barang.hargaBeli)} per {barang.satuan}
          </p>
        )}

        <section className="detail-bagian">
          <h3>Stok per merek</h3>
          {barang.stokMerek.length === 0 ? (
            <p className="detail-kosong">Belum ada stok per merek.</p>
          ) : (
            <ul className="detail-riwayat">
              {barang.stokMerek.map((r) => (
                <li key={r.merekId} className="detail-baris padat">
                  <span>{r.nama}</span>
                  <span className="angka">
                    {formatAngka(r.stok)} {barang.satuan}
                  </span>
                </li>
              ))}
              {sisa > 0 ? (
                <li className="detail-baris padat">
                  <span>Merek belum diketahui</span>
                  <span className="angka">
                    {formatAngka(sisa)} {barang.satuan}
                  </span>
                </li>
              ) : null}
            </ul>
          )}
          <div className="kelompok-tombol">
            <Tombol disabled aria-describedby="alasan-koreksi">
              Koreksi stok
            </Tombol>
          </div>
          <p id="alasan-koreksi" className="detail-kosong">
            {ALASAN_KOREKSI}
          </p>
        </section>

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
              {katalog.kategori.map((slug) => (
                <Tag key={slug} nada="emas">
                  {namaKategori(slug)}
                </Tag>
              ))}
              {merek.slice(0, 6).map((m) => (
                <Tag key={m}>{m}</Tag>
              ))}
            </div>
          </section>
        ) : null}

        <div className="detail-aksi">
          <Tombol onClick={() => setUbah(true)}>Ubah harga</Tombol>
          <Tombol varian="teks" onClick={onTutup}>
            Tutup
          </Tombol>
        </div>
      </Dialog>
      {ubah ? (
        <DialogUbahHarga
          barang={barang}
          onTutup={() => setUbah(false)}
          onSimpan={async (data) => {
            await onUbahHarga(barang, data)
            setUbah(false)
          }}
        />
      ) : null}
    </>
  )
}
