import { useRecorder } from './useRecorder.js'
import Barang from './Barang.jsx'
import Prediksi from './Prediksi.jsx'
import './App.css'

const BUTTON_LABELS = {
  siap: 'Rekam',
  meminta: 'Menunggu izin mikrofon…',
  merekam: 'Berhenti',
  mengirim: 'Memproses…',
}

const STATUS_TEXT = {
  siap: '',
  meminta: 'Menunggu izin mikrofon.',
  merekam: 'Sedang merekam.',
  mengirim: 'Rekaman sedang diubah menjadi teks.',
}

const numberFormat = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
})

function App() {
  const { status, seconds, result, error, start, stop } = useRecorder()
  const recording = status === 'merekam'
  const busy = status === 'meminta' || status === 'mengirim'

  return (
    <div className="page">
      <header className="masthead">
        <span className="wordmark">Sowara</span>
      </header>

      <main className="content">
        <h1>Ucapkan transaksinya</h1>
        <p className="lead">
          Contoh: “Sarimi laku tiga bungkus”. Satu rekaman maksimal 30 detik.
        </p>

        <div className="controls">
          <button
            type="button"
            className={recording ? 'record record-active' : 'record'}
            onClick={recording ? stop : start}
            disabled={busy}
          >
            {BUTTON_LABELS[status]}
          </button>
          {recording && (
            <span className="indicator">
              <span className="dot" aria-hidden="true" />
              Merekam {seconds} dtk
            </span>
          )}
        </div>

        <p className="visually-hidden" role="status">
          {STATUS_TEXT[status]}
        </p>

        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}

        {result && (
          <section className="result" aria-live="polite">
            <h2>Hasil</h2>
            <p className="transcript">
              {result.text || 'Tidak ada kata yang terdengar jelas.'}
            </p>
            <dl>
              <div>
                <dt>Durasi rekaman</dt>
                <dd>{numberFormat.format(result.durasi_s)} detik</dd>
              </div>
              <div>
                <dt>Waktu proses</dt>
                <dd>{numberFormat.format(result.waktu_s)} detik</dd>
              </div>
            </dl>
          </section>
        )}

        <Barang />
        <Prediksi />
      </main>

      <footer className="colophon">
        Rekaman dikirim ke server untuk diubah menjadi teks.
      </footer>
    </div>
  )
}

export default App