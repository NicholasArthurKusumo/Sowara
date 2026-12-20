import Bergulir from '../ui/Bergulir.jsx'

function Rincian({ nilai, kunci }) {
  return (
    <p className="br-rincian">
      <span>
        <Bergulir nilai={nilai?.terkonfirmasi} kunci={`${kunci}-sudah`} /> Terkonfirmasi
      </span>
      <span>
        <Bergulir nilai={nilai?.belum_dikonfirmasi} kunci={`${kunci}-belum`} /> Belum dikonfirmasi
      </span>
    </p>
  )
}

export function KartuRingkasan({ ringkasan, galat, onUlang }) {
  return (
    <section className="br-kartu br-hari" aria-labelledby="br-hari-judul" data-varian="ringkasan">
      <h2 id="br-hari-judul">Transaksi Hari ini</h2>
      <p className="br-hari-total">
        <strong><Bergulir nilai={ringkasan?.total.jumlah} kunci="hari-total" /></strong> Transaksi
      </p>
      {galat ? (
        <p className="br-galat" role="alert">
          {galat}{' '}
          <button type="button" className="br-tautan" onClick={onUlang}>
            Coba lagi
          </button>
        </p>
      ) : null}
      <div className="br-hari-dua">
        <div className="br-hari-sisi">
          <strong><Bergulir nilai={ringkasan?.pembelian.jumlah} kunci="hari-beli" /></strong>
          <Rincian nilai={ringkasan?.pembelian} kunci="hari-beli" />
          <h3>
            Transaksi
            <br />
            Pembelian Barang
          </h3>
        </div>
        <div className="br-hari-sisi br-hari-kanan">
          <strong><Bergulir nilai={ringkasan?.penjualan.jumlah} kunci="hari-jual" /></strong>
          <Rincian nilai={ringkasan?.penjualan} kunci="hari-jual" />
          <h3>
            Transaksi
            <br />
            Penjualan Barang
          </h3>
        </div>
      </div>
    </section>
  )
}

export function KartuMengolah() {
  return (
    <section className="br-kartu br-hari br-mengolah" data-varian="mengolah">
      <h2 role="status">
        Sabar ya
        <br />
        Transaksimu sedang diolah
      </h2>
    </section>
  )
}
