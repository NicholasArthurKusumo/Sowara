function Rincian({ nilai }) {
  return (
    <p className="br-rincian">
      <span>{nilai?.terkonfirmasi ?? '–'} Terkonfirmasi</span>
      <span>{nilai?.belum_dikonfirmasi ?? '–'} Belum dikonfirmasi</span>
    </p>
  )
}

export function KartuRingkasan({ ringkasan, galat, onUlang }) {
  return (
    <section className="br-kartu br-hari" aria-labelledby="br-hari-judul" data-varian="ringkasan">
      <h2 id="br-hari-judul">Transaksi Hari ini</h2>
      <p className="br-hari-total">
        <strong>{ringkasan?.total.jumlah ?? '–'}</strong> Transaksi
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
          <strong>{ringkasan?.pembelian.jumlah ?? '–'}</strong>
          <Rincian nilai={ringkasan?.pembelian} />
          <h3>
            Transaksi
            <br />
            Pembelian Barang
          </h3>
        </div>
        <div className="br-hari-sisi br-hari-kanan">
          <strong>{ringkasan?.penjualan.jumlah ?? '–'}</strong>
          <Rincian nilai={ringkasan?.penjualan} />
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
