import { useEffect, useId, useRef, useState } from 'react'
import { useStagger } from '../lib/useStatus.js'
import Tombol from '../components/ui/Tombol.jsx'
import GrafikBatang from '../components/analisa/GrafikBatang.jsx'
import TombolPdf from '../components/analisa/TombolPdf.jsx'
import { masukStore, penjualanStore, prediksiStore, warungStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'
import { useDaftarBarang } from '../services/barang.js'
import { barangTerlaris, hitungPerkiraan, susunHarian } from '../services/analisa.js'
import { buatId, formatRupiah, formatTanggal } from '../lib/format.js'
import { gerakDikurangi } from '../lib/ringan.js'
import Bergulir from '../components/ui/Bergulir.jsx'
import { pindah } from '../lib/router.jsx'
import { tampilkan } from '../store/notifikasi.js'

const URUTAN = ':scope > header, :scope > .analisa-isi:not([aria-hidden]) > *, :scope > .antrean-kosong'

export default function Analisa() {
  const penjualan = useStore(penjualanStore)
  const masuk = useStore(masukStore)
  const tersimpan = useStore(prediksiStore)
  const warung = useStore(warungStore)
  const daftar = useDaftarBarang()
  const idPilihan = useId()
  const [hari, setHari] = useState(7)
  const [pilihan, setPilihan] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const akar = useRef(null)
  useStagger(akar, URUTAN, 'layar', memuat)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMemuat(false))
    return () => cancelAnimationFrame(id)
  }, [])

  const barangId = pilihan ?? barangTerlaris(penjualan, daftar) ?? 'semua'
  const barang = daftar.find((b) => b.id === barangId) ?? null
  const kosong = penjualan.length === 0 && masuk.length === 0
  const sekarang = Date.now()
  const harian = susunHarian({ penjualan, masuk, hari, barangId: barang ? barang.id : 'semua', sekarang })
  const perkiraan = barang ? hitungPerkiraan({ penjualan, barang, sekarang }) : null
  const animasi = !gerakDikurangi()
  const urut = [...tersimpan].sort((a, b) => b.dibuat - a.dibuat)

  function simpanPerkiraan() {
    if (!perkiraan || !perkiraan.cukup) return
    prediksiStore.ubah((lama) => [
      ...lama,
      {
        id: buatId('prediksi'),
        dibuat: Date.now(),
        barangId: perkiraan.barangId,
        nama: perkiraan.nama,
        rataHarian: perkiraan.rataHarian,
        hariHabis: perkiraan.hariHabis,
        nilai: perkiraan.nilai,
      },
    ])
    tampilkan({ judul: 'Perkiraan tersimpan.', durasi: 5000 })
  }

  function hapusPerkiraan(id) {
    prediksiStore.ubah((lama) => lama.filter((p) => p.id !== id))
  }

  function siapkanPdf() {
    const dibuat = Date.now()
    const awal = harian.baris[0].mulai
    const akhir = harian.baris[harian.baris.length - 1].mulai
    return {
      warung: warung.nama,
      periode: `${formatTanggal(awal)} sampai ${formatTanggal(akhir)}`,
      namaBarang: barang ? barang.label : 'Semua barang',
      dibuat,
      semua: harian.semua,
      satuan: barang?.satuan ?? '',
      ringkas: harian.ringkas,
      harian: harian.baris,
      perkiraan: harian.semua ? null : perkiraan,
      tersimpan: urut,
    }
  }

  const ringkasanBarang = harian.semua ? 'jumlah catatan per hari' : `jumlah dalam ${barang?.satuan ?? ''}`

  return (
    <div className="analisa" ref={akar}>
      <header className="pembuka">
        <h1 className="pembuka-judul" aria-label="Analisa penjualan">
          <span aria-hidden="true">Analisa</span>
        </h1>
        <div className="pembuka-bawah analisa-bawah">
          <p>Penjualan, barang masuk, dan perkiraan stok dari catatan yang sudah kamu konfirmasi.</p>
          <TombolPdf kosong={kosong} siapkan={siapkanPdf} />
          {kosong ? null : (
            <div className="analisa-kontrol">
              <div className="kelompok-tombol" role="group" aria-label="Rentang waktu">
                {[7, 30].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="tombol tombol-sekunder"
                    aria-pressed={hari === n}
                    onClick={() => setHari(n)}
                  >
                    {n} hari
                  </button>
                ))}
              </div>
              <div className="isian">
                <label className="isian-label" htmlFor={idPilihan}>
                  Barang
                </label>
                <select
                  id={idPilihan}
                  className="isian-kontrol"
                  value={barang ? barang.id : 'semua'}
                  onChange={(e) => setPilihan(e.target.value)}
                >
                  <option value="semua">Semua barang</option>
                  {daftar.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </header>

      {memuat ? (
        <div className="analisa-isi" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="kerangka-grafik padat" />
          ))}
        </div>
      ) : kosong ? (
        <div className="antrean-kosong padat">
          <h2>Belum ada data</h2>
          <p>Grafik muncul setelah ada catatan yang kamu konfirmasi di Catat transaksi.</p>
          <Tombol varian="primer" onClick={() => pindah('/beranda')}>
            Catat transaksi
          </Tombol>
        </div>
      ) : (
        <div className="analisa-isi">
          <GrafikBatang
            judul="Penjualan per hari"
            ringkasan={`total ${formatRupiah(harian.ringkas.total)} dalam ${hari} hari`}
            data={harian.baris}
            seri={[{ kunci: 'rupiah', nama: 'Penjualan' }]}
            format={formatRupiah}
            tumbuh={animasi}
            kunciUlang={`${hari}-${barangId}`}
          />

          <dl className="ringkasan padat">
            <div>
              <dt>Total penjualan</dt>
              <dd className="angka"><Bergulir nilai={harian.ringkas.total} kunci="analisa-total" format={formatRupiah} /></dd>
            </div>
            <div>
              <dt>Catatan terjual</dt>
              <dd className="angka"><Bergulir nilai={harian.ringkas.catatanTerjual} kunci="analisa-terjual" /></dd>
            </div>
            <div>
              <dt>Catatan masuk</dt>
              <dd className="angka"><Bergulir nilai={harian.ringkas.catatanMasuk} kunci="analisa-masuk" /></dd>
            </div>
          </dl>

          <GrafikBatang
            judul="Terjual dan masuk"
            ringkasan={ringkasanBarang}
            data={harian.baris}
            seri={[
              { kunci: 'terjual', nama: 'Terjual' },
              { kunci: 'masuk', nama: 'Masuk' },
            ]}
          />

          <section className="perkiraan" aria-label="Perkiraan 7 hari ke depan">
            {perkiraan && perkiraan.cukup ? (
              <>
                <GrafikBatang
                  judul="Perkiraan 7 hari ke depan"
                  ringkasan={`perkiraan terjual ${perkiraan.nama} per hari`}
                  data={perkiraan.hari}
                  seri={[{ kunci: 'nilai', nama: 'Perkiraan terjual' }]}
                />
                {perkiraan.hariHabis !== null ? (
                  <p className="perkiraan-habis">
                    {`Stok ${perkiraan.nama} diperkirakan habis dalam ${perkiraan.hariHabis} hari.`}
                  </p>
                ) : null}
              </>
            ) : (
              <div className="perkiraan-kosong padat">
                <h2 className="grafik-judul">Perkiraan 7 hari ke depan</h2>
                <p>
                  {perkiraan
                    ? 'Data belum cukup. Perkiraan muncul setelah barang ini terjual di minimal 3 hari berbeda.'
                    : 'Pilih satu barang untuk melihat perkiraan.'}
                </p>
              </div>
            )}
            <p className="perkiraan-ket">Perkiraan dari rata-rata penjualan 7 hari terakhir. Ini hanya perkiraan.</p>
            <Tombol onClick={simpanPerkiraan} disabled={!perkiraan || !perkiraan.cukup}>
              Simpan perkiraan
            </Tombol>
          </section>

          <section className="tersimpan" aria-labelledby="judul-tersimpan">
            <h2 id="judul-tersimpan" className="grafik-judul">
              Perkiraan tersimpan
            </h2>
            {urut.length === 0 ? (
              <p className="detail-kosong">Belum ada perkiraan tersimpan.</p>
            ) : (
              <ul className="tersimpan-daftar">
                {urut.map((p) => (
                  <li key={p.id} className="tersimpan-baris padat">
                    <span className="angka">{formatTanggal(p.dibuat)}</span>
                    <span>{p.nama}</span>
                    <span className="angka">
                      {p.hariHabis === null ? '' : `Habis dalam ${p.hariHabis} hari`}
                    </span>
                    <Tombol varian="teks" onClick={() => hapusPerkiraan(p.id)} aria-label={`Hapus perkiraan ${p.nama}`}>
                      Hapus
                    </Tombol>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
