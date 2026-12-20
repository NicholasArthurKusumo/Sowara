import { useEffect, useRef } from 'react'
import Ikon from '../ui/Ikon.jsx'
import Tombol from '../ui/Tombol.jsx'
import Pita from '../ui/Pita.jsx'
import { formatTanggal } from '../../lib/format.js'
import { gerakDikurangi } from '../../lib/ringan.js'

const BATANG = 7
const POLA_STATIS = [0.3, 0.5, 0.75, 1, 0.75, 0.5, 0.3]

function Gelombang({ analyser }) {
  const ref = useRef(null)

  useEffect(() => {
    const batang = Array.from(ref.current.children)
    const statis = gerakDikurangi() || !analyser
    if (statis) {
      batang.forEach((el, i) => {
        el.style.transform = `scaleY(${POLA_STATIS[i]})`
      })
      return undefined
    }
    const data = new Uint8Array(analyser.frequencyBinCount)
    let bingkai = 0
    let terakhir = 0
    const gambar = (waktu) => {
      bingkai = requestAnimationFrame(gambar)
      if (waktu - terakhir < 33) return
      terakhir = waktu
      analyser.getByteFrequencyData(data)
      const lebar = Math.floor(data.length * 0.5) / BATANG
      batang.forEach((el, i) => {
        let jumlah = 0
        const awal = Math.floor(i * lebar)
        for (let k = awal; k < awal + lebar; k += 1) jumlah += data[k] ?? 0
        const nilai = jumlah / Math.max(1, Math.floor(lebar)) / 255
        el.style.transform = `scaleY(${Math.min(1, 0.18 + nilai * 1.4)})`
      })
    }
    bingkai = requestAnimationFrame(gambar)
    return () => cancelAnimationFrame(bingkai)
  }, [analyser])

  return (
    <span className="gelombang" ref={ref} aria-hidden="true">
      {Array.from({ length: BATANG }, (_, i) => (
        <span key={i} className="gelombang-batang" />
      ))}
    </span>
  )
}

function Kerangka() {
  return (
    <div className="kerangka-daftar" aria-hidden="true">
      <span className="kerangka" />
      <span className="kerangka" />
      <span className="kerangka" />
    </div>
  )
}

export default function PanelMikrofon({
  keadaan,
  namaWarung,
  analyser,
  liveText,
  pesanGalat,
  onMulai,
  onSelesai,
  onBatal,
  onCobaLagi,
}) {
  const tanggal = formatTanggal(Date.now())
  const mendengar = keadaan === 'mendengarkan'
  const memuat = keadaan === 'memuat'
  const idle = keadaan === 'siap' || keadaan === 'meminta'

  return (
    <section className="panel kaca" aria-labelledby="judul-panel" data-keadaan={keadaan}>
      <header className="panel-kepala">
        <p className="panel-tanggal">{tanggal}</p>
        <p className="panel-warung">{namaWarung}</p>
      </header>

      <div className="panel-panggung">
        {idle ? (
          <>
            <h2 id="judul-panel" className="kata-raksasa">
              <span>Ketuk</span>
              <span>untuk</span>
              <span>bicara</span>
            </h2>
            <button
              type="button"
              className="mik"
              onClick={onMulai}
              disabled={keadaan === 'meminta'}
              aria-labelledby="judul-panel"
            >
              <Ikon nama="mikrofon" ukuran={56} />
            </button>
          </>
        ) : null}

        {mendengar ? (
          <>
            <button
              type="button"
              className="mik mik-dengar"
              onClick={onSelesai}
              aria-label="Selesai bicara"
            >
              <Gelombang analyser={analyser} />
            </button>
            <h2 id="judul-panel" className="panel-judul" role="status">
              Sedang mendengarkan...
            </h2>
          </>
        ) : null}

        {memuat ? (
          <>
            <div className="mik mik-diam" aria-hidden="true">
              <Ikon nama="mikrofon" ukuran={56} />
            </div>
            <h2 id="judul-panel" className="panel-judul" role="status">
              Memproses suaramu...
            </h2>
          </>
        ) : null}

        {keadaan === 'tidak_jelas' ? (
          <>
            <button type="button" className="mik" onClick={onCobaLagi} aria-label="Coba lagi">
              <Ikon nama="mikrofon" ukuran={56} />
            </button>
            <h2 id="judul-panel" className="panel-judul">
              Coba bicara lagi sambil dekat ke mikrofon.
            </h2>
          </>
        ) : null}

        {keadaan === 'izin' ? (
          <>
            <div className="mik mik-diam" aria-hidden="true">
              <Ikon nama="mikrofon-mati" ukuran={56} />
            </div>
            <h2 id="judul-panel" className="panel-judul">
              Mikrofon belum diizinkan
            </h2>
          </>
        ) : null}

        {keadaan === 'lainnya' ? (
          <>
            <button type="button" className="mik" onClick={onCobaLagi} aria-label="Coba lagi">
              <Ikon nama="mikrofon" ukuran={56} />
            </button>
            <h2 id="judul-panel" className="panel-judul">
              Belum berhasil mencatat
            </h2>
          </>
        ) : null}
      </div>

      <div className="panel-bawah">
        {idle ? (
          <p className="panel-keterangan">
            Sebut barang dan jumlahnya. Berhenti sendiri kalau kamu diam sebentar.
          </p>
        ) : null}

        {mendengar ? (
          <>
            <p className="panel-keterangan">
              Sebut barang dan jumlahnya. Ketuk lagi kalau sudah selesai.
            </p>
            {liveText ? (
              <div className="terdengar padat">
                <p className="terdengar-label">Yang terdengar</p>
                <p>{liveText}</p>
              </div>
            ) : null}
            <div className="kelompok-tombol">
              <Tombol varian="primer" onClick={onSelesai}>
                Selesai bicara
              </Tombol>
              <Tombol onClick={onBatal}>Ga jadi</Tombol>
            </div>
            <p className="panel-keterangan">
              Catatan masuk ke daftar “Belum dikonfirmasi”. Belum ada yang tersimpan.
            </p>
          </>
        ) : null}

        {memuat ? (
          <>
            <p className="panel-keterangan panel-proses">
              <Ikon nama="pemuat" ukuran={20} className="pemuat" />
              <span>Sebentar ya, Sowara sedang menulis catatannya.</span>
            </p>
            <Kerangka />
          </>
        ) : null}

        {keadaan === 'tidak_jelas' ? (
          <>
            <Pita
              nada="danger"
              ikon="peringatan"
              genting
              judul="Suaranya kurang jelas"
            >
              Sowara belum bisa menangkap nama barangnya. Kurangi suara di sekitar, lalu ucapkan pelan, misalnya “dua telur”.
            </Pita>
            <Tombol varian="primer" onClick={onCobaLagi}>
              Coba lagi
            </Tombol>
            <p className="panel-keterangan">Tidak ada catatan yang dibuat dari suara ini.</p>
          </>
        ) : null}

        {keadaan === 'izin' ? (
          <>
            <p className="panel-keterangan">
              Izinkan mikrofon di pengaturan peramban, lalu coba lagi.
            </p>
            <Pita nada="danger" ikon="mikrofon-mati" genting>
              Sowara butuh mikrofon supaya bisa mendengar barang yang kamu sebut. Suaramu hanya dipakai untuk mencatat.
            </Pita>
            <div className="cara">
              <h3>Cara mengizinkan</h3>
              <ul>
                <li>Ketuk ikon gembok di sebelah alamat web.</li>
                <li>Pilih “Izinkan” untuk Mikrofon.</li>
                <li>Muat ulang halaman ini.</li>
              </ul>
            </div>
            <Tombol varian="primer" onClick={onCobaLagi}>
              Coba lagi
            </Tombol>
          </>
        ) : null}

        {keadaan === 'lainnya' ? (
          <>
            <Pita nada="danger" ikon="peringatan" genting judul="Belum bisa memproses">
              {pesanGalat || 'Coba lagi sebentar.'}
            </Pita>
            <Tombol varian="primer" onClick={onCobaLagi}>
              Coba lagi
            </Tombol>
          </>
        ) : null}
      </div>
    </section>
  )
}
