import { useEffect, useRef, useState } from 'react'
import { GalatForm, IsiTombol } from '../ui/Status.jsx'
import { AlasanKunci } from '../akun/Auth.jsx'
import { PESAN_MEREK_KOSONG, alasanSimpanMerek, galatTindakan, pesanStokDisimpan } from '../../lib/keadaanBarang.js'
import { DURASI_SOROT_MEREK, perluSorot } from '../../lib/animasiBarang.js'
import { umumkan } from '../../lib/useStatus.js'
import { Isian } from '../akun/DetailTambah.jsx'
import { FotoMerek } from './Foto.jsx'
import { stokTanpaMerek } from '../../lib/barangApi.js'
import { bulat3, formatAngka, formatRupiah, uraiAngka } from '../../lib/format.js'

function periksa(nilai) {
  if (String(nilai).trim() === '') return 'Wajib diisi.'
  const angka = uraiAngka(nilai)
  return Number.isNaN(angka) ? 'Isi angka 0 atau lebih, misalnya 2,5.' : null
}

const teks = (n) => (n == null ? '' : String(n).replace('.', ','))

export function barisMerek(barang, sembunyi) {
  const tutup = new Set(sembunyi)
  const baris = barang.stokMerek.filter((r) => !tutup.has(r.merekId))
  const sisa = stokTanpaMerek(barang)
  return sisa > 0 && !tutup.has('tanpa-merek')
    ? [...baris, { merekId: 'tanpa-merek', nama: 'Tanpa Merek', stok: sisa, tetap: true }]
    : baris
}

export function susunPerubahan(baris, draf) {
  return baris
    .filter((r) => !r.tetap && draf[r.merekId] !== undefined && bulat3(uraiAngka(draf[r.merekId])) !== bulat3(r.stok))
    .map((r) => ({ merek_id: r.merekId, stok: bulat3(uraiAngka(draf[r.merekId])) }))
}

function Gambar({ merek }) {
  if (merek.tetap) return <img className="dt-ikon-tanpa" src="/assets/akun/tanpa-merek.svg" alt="" width="50" height="50" />
  return <FotoMerek merek={merek} kelas="dt-merek-foto" />
}

function Baris({ barang, merek, online, terkunci, onMulai, onSelesai, onSimpan }) {
  const [mengubah, setMengubah] = useState(false)
  const [stok, setStok] = useState('')
  const [hapus, setHapus] = useState(false)
  const [galat, setGalat] = useState(null)
  const [galatServer, setGalatServer] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [sorot, setSorot] = useState(false)
  const jedaSorot = useRef(null)

  useEffect(() => () => clearTimeout(jedaSorot.current), [])

  function mulai() {
    setStok(teks(merek.stok))
    setHapus(false)
    setGalat(null)
    setGalatServer('')
    setMengubah(true)
    onMulai()
  }

  function tutup() {
    setMengubah(false)
    setHapus(false)
    setGalat(null)
    setGalatServer('')
    onSelesai()
  }

  async function simpan() {
    if (sibuk) return
    const pesan = merek.tetap ? null : periksa(stok)
    setGalat(pesan)
    if (pesan) return
    setSibuk(true)
    setGalatServer('')
    try {
      const perubahan = susunPerubahan([merek], { [merek.merekId]: stok })
      await onSimpan({ perubahan, hapus: hapus ? [merek.merekId] : [] })
      if (perluSorot({ perubahan, hapus })) {
        setSorot(true)
        clearTimeout(jedaSorot.current)
        jedaSorot.current = setTimeout(() => setSorot(false), DURASI_SOROT_MEREK)
      }
      umumkan(hapus ? `${merek.nama} dihapus dari daftar` : pesanStokDisimpan(merek.nama))
      tutup()
    } catch (e) {
      setGalatServer(galatTindakan(e, 'Menyimpan stok', online))
    } finally {
      setSibuk(false)
    }
  }

  const salah = mengubah && !merek.tetap ? periksa(stok) : null
  const berubah = hapus || susunPerubahan([merek], { [merek.merekId]: stok }).length > 0
  const alasan = mengubah ? alasanSimpanMerek({ sibuk, online, berubah, galatInput: Boolean(salah) }) : null
  const idAlasan = `alasan-simpan-${merek.merekId}`
  const hargaJual = formatRupiah(barang.harga)
  const hargaBeli = barang.hargaBeli === null ? 'Belum diisi' : formatRupiah(barang.hargaBeli)

  return (
    <li className="dt-merek" data-aktif={mengubah ? '' : undefined} data-hapus={hapus ? '' : undefined} data-sorot={sorot ? '' : undefined}>
      <div className="dt-merek-dalam">
        <div className="dt-merek-gambar">
          <Gambar merek={merek} />
        </div>
        <div className="dt-merek-isi">
          <div className="dt-merek-kepala">
            <p className="dt-merek-nama">{merek.nama}</p>
            {mengubah ? (
              <div className="dt-merek-aksi">
                {merek.tetap ? null : (
                  <button type="button" className="dt-tombol-kecil dt-tombol-pink" onClick={() => setHapus((x) => !x)} disabled={sibuk} aria-pressed={hapus}>
                    {hapus ? 'Urungkan' : 'Hapus'}
                  </button>
                )}
                <button type="button" className="dt-tombol-kecil dt-tombol-pink" onClick={tutup} disabled={sibuk}>
                  Batal
                </button>
                <button
                  type="button"
                  className="dt-tombol-kecil dt-tombol-gelap"
                  onClick={() => (alasan ? null : simpan())}
                  aria-disabled={alasan ? 'true' : undefined}
                  aria-describedby={alasan ? idAlasan : undefined}
                  aria-busy={sibuk || undefined}
                >
                  <IsiTombol sibuk={sibuk}>Simpan</IsiTombol>
                </button>
              </div>
            ) : (
              <button type="button" className="dt-tombol-kecil" onClick={mulai} disabled={terkunci} aria-label={`Kelola ${merek.nama}`}>
                Kelola
              </button>
            )}
          </div>
          <AlasanKunci id={idAlasan} teks={alasan} />
          {galatServer ? <GalatForm pesan={galatServer} onUlang={simpan} /> : null}
          <div className="dt-isian-kisi">
            <Isian label="Harga Beli *" value={hargaBeli} readOnly tabIndex={-1} />
            <Isian label="Harga Jual *" value={hargaJual} readOnly tabIndex={-1} />
            {mengubah && !merek.tetap ? (
              <Isian label="Stok Saat ini *" inputMode="decimal" value={stok} galat={galat} onChange={(e) => setStok(e.target.value)} />
            ) : (
              <Isian label="Stok Saat ini *" value={`${formatAngka(merek.stok)} ${barang.satuan}`} readOnly tabIndex={-1} />
            )}
            {mengubah ? <Isian label="Satuan Stok Utama" value={barang.satuan} readOnly tabIndex={-1} /> : null}
          </div>
          {hapus ? <p className="dt-merek-catatan">Akan dihapus dari daftar saat kamu menekan Simpan.</p> : null}
        </div>
      </div>
    </li>
  )
}

export default function DaftarMerek({ barang, sembunyi, online, onSimpan, onUbahHarga }) {
  const [aktif, setAktif] = useState(0)
  const baris = barisMerek(barang, sembunyi)
  return (
    <section className="dt-panel" aria-labelledby="judul-merek">
      <div className="dt-panel-kepala">
        <img src="/assets/akun/keranjang-panel.svg" alt="" width="37" height="33" />
        <h2 id="judul-merek">Daftar Merek {barang.nama}</h2>
        {onUbahHarga ? (
          <button type="button" className="dt-tombol-kecil dt-ubah-harga" onClick={onUbahHarga}>
            Ubah harga
          </button>
        ) : null}
      </div>
      {baris.length === 0 ? (
        <p className="dt-kosong">{PESAN_MEREK_KOSONG}</p>
      ) : (
        <ul className="dt-daftar">
          {baris.map((r) => (
            <Baris
              key={r.merekId}
              barang={barang}
              merek={r}
              online={online}
              terkunci={false}
              onMulai={() => setAktif((n) => n + 1)}
              onSelesai={() => setAktif((n) => Math.max(0, n - 1))}
              onSimpan={onSimpan}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
