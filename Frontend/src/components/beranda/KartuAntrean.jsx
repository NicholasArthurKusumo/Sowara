import { pindah, Tautan } from '../../lib/router.jsx'
import { jamPendek, labelJenis, tanggalPanjang } from '../../lib/transaksiAturan.js'
import IkonKotak from './IkonKotak.jsx'
import { UangBergulir } from '../ui/Bergulir.jsx'

function Baris({ grup, sibuk, banyak, onKonfirmasi }) {
  const id = `br-alasan-${grup.kunci}`
  const arah = grup.jenis.length === 1 && grup.jenis[0] === 'masuk' ? 'masuk' : 'keluar'

  const tujuan = `/transaksi/${encodeURIComponent(grup.kunci)}`

  return (
    <li
      className="br-baris"
      data-keluar={sibuk ? '' : undefined}
      onClick={(event) => {
        if (!event.target.closest('button, a')) pindah(tujuan)
      }}
    >
      <h3>
        <Tautan ke={tujuan}>{grup.nomor ? `Transaksi Ke - ${grup.nomor}` : 'Transaksi Baru'}</Tautan>
      </h3>
      <p className="br-baris-tanggal">
        <img src="/assets/beranda/kalender.svg" alt="Tanggal" />
        {tanggalPanjang(grup.waktu)}
      </p>
      <p className="br-baris-jam">
        <img src="/assets/beranda/jam.svg" alt="Waktu" />
        {jamPendek(grup.waktu)}
      </p>
      <p className="br-baris-item">
        <IkonKotak arah={arah} />
        {grup.jumlahItem} item
      </p>
      <p className="br-baris-uang">
        <img src="/assets/beranda/uang.svg" alt="Uang" />
        <UangBergulir uang={grup.uang} kunci={`antre-${grup.kunci}`} diam={banyak} />
      </p>
      <div className="br-baris-jenis">
        {grup.jenis.map((jenis) => (
          <span key={jenis} className="br-jenis" data-tak-diketahui={jenis === 'tidak_diketahui'}>
            {labelJenis(jenis)}
          </span>
        ))}
      </div>
      <span className="br-lencana br-baris-lencana" data-yakin={grup.yakin}>
        {grup.yakin ? 'Yakin' : 'Ragu'}
      </span>
      <div className="br-baris-aksi">
        <button
          type="button"
          className="br-tombol"
          disabled={Boolean(grup.alasan) || sibuk}
          aria-describedby={grup.alasan ? id : undefined}
          onClick={() => onKonfirmasi(grup)}
        >
          Konfirmasi
        </button>
        {grup.alasan ? (
          <p id={id} className="br-alasan">
            {grup.alasan}
          </p>
        ) : null}
      </div>
    </li>
  )
}

export default function KartuAntrean({ ref, grup, siap, sibuk, pesan, galat, onUlang, onKonfirmasi }) {
  return (
    <section ref={ref} className="br-kartu br-antrean" aria-labelledby="br-antrean-judul" tabIndex={-1}>
      <h2 id="br-antrean-judul">Antrean Konfirmasi Pencatatan Barang</h2>
      <p>Pencatatan barang yang telah kamu lakukan akan muncul disini</p>
      {pesan ? (
        <p className="br-galat" role="alert">
          {pesan}
        </p>
      ) : null}
      {galat ? (
        <div className="br-galat" role="alert">
          <p>{galat}</p>
          <button type="button" className="br-tautan" onClick={onUlang}>
            Coba lagi
          </button>
        </div>
      ) : null}
      {grup.length ? (
        <ul className="gerak-daftar">
          {grup.map((g) => (
            <Baris key={g.kunci} grup={g} sibuk={sibuk === g.kunci} banyak={grup.length > 12} onKonfirmasi={onKonfirmasi} />
          ))}
        </ul>
      ) : siap ? (
        <p className="br-antrean-kosong">Belum ada Transaksi apapun yang belum dikonfirmasi</p>
      ) : galat ? null : (
        <div className="br-antrean-kerangka" aria-busy="true" aria-label="Memuat antrean">
          <span />
          <span />
          <span />
        </div>
      )}
    </section>
  )
}
