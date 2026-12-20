import { useState } from 'react'

const JUDUL = {
  siap: 'Tekan untuk mulai mencatat',
  merekam: 'Tekan kembali bila sudah berhenti bicara',
  tunggu: 'Tunggu sebentar ya ...',
  offline: 'Perekaman dijeda',
}

const KETERANGAN = {
  merekam: 'Silahkan sebut transaksi mu',
  tunggu: 'Setelah transaksi mu selesai kamu akan bisa berbicara kembali',
  offline: 'Butuh internet untuk memproses suara',
}

export default function KartuMikrofon({ keadaan, meminta, galat, onTekan, onTeks, onBerkas }) {
  const [teks, setTeks] = useState('')
  const terkunci = keadaan === 'tunggu' || keadaan === 'offline'
  const sibuk = terkunci || keadaan === 'merekam'

  return (
    <section className="br-kartu br-mik" aria-labelledby="br-mik-judul" data-keadaan={keadaan}>
      <h2 id="br-mik-judul" role="status">
        {JUDUL[keadaan]}
      </h2>
      <button
        type="button"
        className="br-mik-tombol"
        onClick={onTekan}
        disabled={terkunci || meminta}
        aria-label={keadaan === 'merekam' ? 'Berhenti merekam' : 'Mulai merekam'}
        aria-describedby="br-mik-keterangan"
      >
        <img className="br-mik-lingkaran" src={`/assets/beranda/${terkunci ? 'lingkaran-redup' : 'lingkaran'}.svg`} alt="" />
        {keadaan === 'merekam' ? <img className="br-mik-jeda" src="/assets/beranda/jeda.svg" alt="" /> : null}
        {keadaan === 'siap' ? <img className="br-mik-ikon" src="/assets/beranda/mik.svg" alt="" /> : null}
        {terkunci ? (
          <>
            <img className="br-mik-ikon" src="/assets/beranda/mik-mati.svg" alt="" />
            <img className="br-mik-garis" src="/assets/beranda/mik-garis.svg" alt="" />
          </>
        ) : null}
      </button>
      <p id="br-mik-keterangan" className="br-mik-keterangan">
        {KETERANGAN[keadaan] ?? (
          <>
            Contoh: “Sarimi laku tiga bungkus”.
            <br />
            Satu rekaman maksimal 30 detik.
          </>
        )}
      </p>
      {galat && keadaan === 'siap' ? (
        <p className="br-galat" role="alert">
          {galat}
        </p>
      ) : null}
      <details className="br-cadangan">
        <summary>Ketik atau unggah rekaman</summary>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!teks.trim() || sibuk) return
            onTeks(teks.trim())
            setTeks('')
          }}
        >
          <label htmlFor="br-teks">Ketik transaksi</label>
          <div className="br-cadangan-baris">
            <input id="br-teks" value={teks} maxLength={500} onChange={(e) => setTeks(e.target.value)} />
            <button type="submit" className="br-tombol br-tombol-krem" disabled={sibuk || !teks.trim()}>
              Catat
            </button>
          </div>
        </form>
        <label htmlFor="br-berkas">Unggah rekaman suara</label>
        <input
          id="br-berkas"
          type="file"
          accept="audio/*"
          disabled={sibuk}
          onChange={(event) => {
            const berkas = event.target.files?.[0]
            event.target.value = ''
            if (berkas) onBerkas(berkas)
          }}
        />
      </details>
    </section>
  )
}
