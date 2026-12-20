import { useState } from 'react'
import Dialog from '../ui/Dialog.jsx'
import Tombol from '../ui/Tombol.jsx'
import Tag from '../ui/Tag.jsx'
import Pita from '../ui/Pita.jsx'
import Input from '../ui/Input.jsx'
import DialogKelolaMerek from './DialogKelolaMerek.jsx'
import DialogAturBarang from '../DialogAturBarang.jsx'
import { cariKatalog } from '../../services/katalog.js'
import { DESKRIPSI } from '../../services/deskripsi.js'
import { aturMerekDijual, hapusDariDaftar, simpanStokMerek, ubahBarang } from '../../services/barang.js'
import { penyesuaianStore, stokMerekStore } from '../../store/index.js'
import { useStore } from '../../store/buatStore.js'
import { tampilkan } from '../../store/notifikasi.js'
import {
  formatAngka,
  uraiAngka,
  bulat3,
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
  const [kelolaMerek, setKelolaMerek] = useState(false)
  const [nilai, setNilai] = useState({})
  const [selisihBaru, setSelisihBaru] = useState(null)
  const semuaStokMerek = useStore(stokMerekStore)
  const semuaPenyesuaian = useStore(penyesuaianStore)
  const katalog = cariKatalog(barang.produkId)
  const habis = barang.stok <= 0

  const barisMerek = semuaStokMerek
    .filter((r) => r.barangId === barang.id)
    .map((r) => ({
      merekId: r.merekId,
      nama: katalog?.merek.find((m) => m.merekId === r.merekId)?.nama ?? r.merekId,
      masukan: nilai[r.merekId] ?? String(r.stok).replace('.', ','),
    }))
  const angkaMerek = barisMerek.map((r) => ({
    merekId: r.merekId,
    stok: uraiAngka(r.masukan),
  }))
  const salah = angkaMerek.some((r) => Number.isNaN(r.stok))
  const jumlahMerek = bulat3(angkaMerek.reduce((n, r) => n + (r.stok || 0), 0))
  const belumDiketahui = bulat3(barang.stok - jumlahMerek)
  const selisih = bulat3(jumlahMerek - barang.stok)
  const tandaSelisih = (n) => (n > 0 ? `+${formatAngka(n)}` : `-${formatAngka(Math.abs(n))}`)

  function simpanMerek() {
    if (salah) return
    if (selisih > 0) {
      setSelisihBaru(selisih)
      return
    }
    simpanStokMerek(barang.id, angkaMerek)
    setNilai({})
  }

  function setujuiPenyesuaian() {
    simpanStokMerek(barang.id, angkaMerek)
    setNilai({})
    setSelisihBaru(null)
  }

  const riwayat = penjualan
    .filter((p) => p.barangId === barang.id)
    .sort((a, b) => b.waktu - a.waktu)
  const penyesuaian = semuaPenyesuaian.filter((p) => p.barangId === barang.id)
  const gabungan = [...riwayat, ...penyesuaian].sort((a, b) => b.waktu - a.waktu)
  const batas = Date.now() - 30 * HARI_MS
  const terjual = riwayat.filter((p) => p.waktu >= batas).reduce((n, p) => n + p.jumlah, 0)
  const baris = semua ? gabungan : gabungan.slice(0, BATAS_BARIS)

  const merek = katalog ? katalog.merek.map((m) => m.nama) : []
  const deskripsi = DESKRIPSI[barang.produkId] ?? (katalog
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

        {katalog && katalog.merek.length > 0 ? (
          <section className="detail-bagian">
            <h3>Stok per merek</h3>
            {barisMerek.length === 0 ? (
              <p className="detail-kosong">Belum ada merek yang dipilih.</p>
            ) : (
              <>
                <ul className="detail-riwayat">
                  {barisMerek.map((r) => (
                    <li key={r.merekId} className="detail-baris padat detail-merek">
                      <Input
                        label={`${r.nama} (${barang.satuan})`}
                        inputMode="decimal"
                        galat={Number.isNaN(uraiAngka(r.masukan)) ? 'Isi angka yang benar, ya.' : undefined}
                        value={r.masukan}
                        onChange={(e) => setNilai((n) => ({ ...n, [r.merekId]: e.target.value }))}
                      />
                    </li>
                  ))}
                  <li className="detail-baris padat">
                    <span>Merek belum diketahui</span>
                    <span className="angka">
                      {formatAngka(belumDiketahui)} {barang.satuan}
                    </span>
                    {belumDiketahui < 0 ? <Tag nada="danger">Perlu dicek</Tag> : null}
                  </li>
                </ul>
              </>
            )}
            <div className="kelompok-tombol">
              {barisMerek.length > 0 ? <Tombol onClick={simpanMerek}>Simpan stok merek</Tombol> : null}
              <Tombol varian="teks" onClick={() => setKelolaMerek(true)}>
                Kelola merek
              </Tombol>
            </div>
          </section>
        ) : null}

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

        <section className="detail-bagian">
          <h3>Penjualan barang ini</h3>
          {gabungan.length === 0 ? (
            <p className="detail-kosong">Belum ada penjualan untuk barang ini.</p>
          ) : (
            <>
              <p className="angka">
                Terjual {formatAngka(terjual)} {barang.satuan} dalam 30 hari terakhir.
              </p>
              <ul className="detail-riwayat">
                {baris.map((p) =>
                  p.jenis === 'penyesuaian' ? (
                    <li key={p.id} className="detail-baris padat">
                      <span className="angka">
                        {formatTanggal(p.waktu, false)} {formatJam(p.waktu)}
                      </span>
                      <span className="angka">
                        Penyesuaian stok {tandaSelisih(p.selisih)}
                      </span>
                    </li>
                  ) : (
                    <li key={p.id} className="detail-baris padat">
                      <span className="angka">
                        {formatTanggal(p.waktu, false)} {formatJam(p.waktu)}
                      </span>
                      <span className="angka">
                        {formatAngka(p.jumlah)} {p.satuan}
                        {p.keterangan ? ` · ${p.keterangan}` : ''}
                      </span>
                      <span className="angka detail-harga">{formatRupiah(p.jumlah * p.hargaSatuan)}</span>
                    </li>
                  ),
                )}
              </ul>
              {gabungan.length > BATAS_BARIS && !semua ? (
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
                      tampilkan({ ikon: 'hapus', nada: 'netral', judul: `${barang.label} sudah dihapus dari daftar.`, durasi: 5000 })
                      onTutup()
                    }}
                  >
                    Ya, hapus
                  </Tombol>
                  <Tombol onClick={() => setKonfirmasiHapus(false)}>Batal</Tombol>
                </div>
              }
            >
              {`Hapus ${barang.label}? Catatan penjualan lama tetap tersimpan.`}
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
      {kelolaMerek && katalog ? (
        <DialogKelolaMerek
          judul="Kelola merek"
          merek={katalog.merek}
          awalDicentang={barisMerek.map((r) => r.merekId)}
          onBatal={() => setKelolaMerek(false)}
          onSimpan={(ids) => {
            aturMerekDijual(barang.id, ids)
            setNilai({})
            setKelolaMerek(false)
          }}
        />
      ) : null}
      {selisihBaru !== null ? (
        <Dialog
          terbuka
          onTutup={() => setSelisihBaru(null)}
          judul="Penyesuaian stok"
          kaki={
            <div className="kelompok-tombol">
              <Tombol varian="primer" onClick={setujuiPenyesuaian}>
                Simpan penyesuaian
              </Tombol>
              <Tombol varian="teks" onClick={() => setSelisihBaru(null)}>
                Batal
              </Tombol>
            </div>
          }
        >
          <p className="angka">
            Total sebelumnya {formatAngka(barang.stok)}, jumlah per merek {formatAngka(jumlahMerek)}, selisih{' '}
            {tandaSelisih(selisihBaru)}. Dicatat sebagai penyesuaian stok.
          </p>
        </Dialog>
      ) : null}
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
