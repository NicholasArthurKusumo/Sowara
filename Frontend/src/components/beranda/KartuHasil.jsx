import { pindah, Tautan } from '../../lib/router.jsx'
import { formatAngka, formatRupiah } from '../../lib/format.js'
import { alasanItem, alasanKonfirmasi, labelJenis, namaItem, nilaiItem, ringkasUang, satuanBeda, yakinItem } from '../../lib/transaksiAturan.js'
import IkonKotak from './IkonKotak.jsx'
import Bergulir, { UangBergulir } from '../ui/Bergulir.jsx'

const TANDA_STOK = { masuk: '+', terjual: '−' }

function jumlahTeks(item) {
  if (item.jumlah === null) return 'jumlah belum disebut'
  return `${TANDA_STOK[item.jenis] ?? ''}${formatAngka(item.jumlah)}${item.satuan ? ` ${item.satuan}` : ''}`
}

function uangItem(item, barang) {
  const nilai = nilaiItem(item, barang)
  if (nilai !== null) {
    return (
      <>
        {nilai < 0 ? '-' : '+'} <Bergulir nilai={Math.abs(nilai)} kunci={`hasil-${item.uid}`} format={formatRupiah} />
      </>
    )
  }
  const cocok = barang.find((b) => b.id === item.barangId)
  if (item.jenis === 'masuk' && cocok && (cocok.hargaBeli ?? null) === null) return 'Harga beli belum diisi'
  return null
}

function BarisItem({ item, barang, terkunci, onJenis, onPilihBarang }) {
  const nama = namaItem(item)
  const uang = uangItem(item, barang)
  const beda = satuanBeda(item, barang)
  const alasan = alasanItem(item, barang).join('; ')

  return (
    <li className="br-item">
      <p>
        <strong>{nama}</strong> {jumlahTeks(item)}
        {uang ? <span className="br-uang"> · {uang}</span> : null}
      </p>
      {beda ? <p className="br-item-alasan">Satuan beda: ubah ke {beda}</p> : null}
      {alasan || !item.barangId ? <p className="br-item-alasan">{alasan || 'barang belum dikenali'}</p> : null}
      <div className="br-item-aksi">
        {!item.id && !terkunci ? (
          <select
            aria-label={`Jenis transaksi ${nama}`}
            value={item.jenis ?? ''}
            onChange={(e) => onJenis(item.uid, e.target.value)}
          >
            <option value="" disabled>
              Pilih jenis
            </option>
            <option value="masuk">Barang Masuk</option>
            <option value="terjual">Barang Keluar</option>
          </select>
        ) : null}
        {!terkunci ? (
          <button type="button" className="br-tombol br-tombol-krem" onClick={() => onPilihBarang(item)}>
            {item.barangId ? 'Ganti Item' : 'Pilih Barang'}
          </button>
        ) : null}
      </div>
    </li>
  )
}

export default function KartuHasil({ hasil, barang, onKonfirmasi, onTutup, onHapus, onJenis, onPilihBarang }) {
  const { items, terkonfirmasi, mengirim, pesan, info, teks, kelompokId } = hasil
  const tujuan = `/transaksi/${encodeURIComponent(kelompokId)}`
  const yakin = items.every((i) => yakinItem(i, barang))
  const alasan = terkonfirmasi ? 'Transaksi ini sudah dikonfirmasi.' : alasanKonfirmasi(items, barang)
  const uang = ringkasUang(items, barang)
  const masuk = items.filter((i) => i.jenis === 'masuk').length
  const keluar = items.filter((i) => i.jenis === 'terjual').length

  return (
    <section
      className="br-kartu br-hari br-hasil"
      aria-labelledby="br-hasil-judul"
      data-varian="hasil"
      onClick={(event) => {
        if (!event.target.closest('button, select, a')) pindah(tujuan)
      }}
    >
      <div className="br-hasil-kiri">
        <h2 id="br-hasil-judul">Hasil Pencatatan Terbaru</h2>
        <p className="br-hasil-teks">“{teks}”</p>
        <ul className="br-hasil-daftar gerak-daftar">
          {items.map((item) => (
            <BarisItem
              key={item.uid}
              item={item}
              barang={barang}
              terkunci={terkonfirmasi}
              onJenis={onJenis}
              onPilihBarang={onPilihBarang}
            />
          ))}
        </ul>
        <p className="br-hasil-angka">
          <img src="/assets/beranda/uang-krem.svg" alt="Total uang" />
          <span>
            <UangBergulir uang={uang} kunci={`hasil-${kelompokId}`} />
            {uang.tanpaHargaBeli && (uang.masuk !== null || uang.keluar !== null) ? (
              <small>Harga beli belum diisi untuk sebagian barang</small>
            ) : null}
          </span>
        </p>
        <p className="br-hasil-angka">
          <IkonKotak arah="masuk" krem />
          <span>{masuk} barang masuk</span>
        </p>
        <p className="br-hasil-angka">
          <IkonKotak arah="keluar" krem />
          <span>{keluar} barang keluar</span>
        </p>
      </div>
      <div className="br-hasil-kanan">
        <span className="br-lencana-bingkai">
          <span className="br-lencana" data-yakin={yakin}>
            {yakin ? 'Yakin' : 'Ragu'}
          </span>
        </span>
        <span className="br-jenis br-jenis-terang" data-mati={!masuk}>
          {labelJenis('masuk')}
        </span>
        <span className="br-jenis br-jenis-terang" data-mati={!keluar}>
          {labelJenis('terjual')}
        </span>
        <button
          type="button"
          className="br-tombol br-tombol-gelap"
          aria-disabled={alasan || mengirim ? 'true' : undefined}
          aria-describedby={alasan ? 'br-hasil-alasan' : undefined}
          onClick={alasan || mengirim ? undefined : onKonfirmasi}
        >
          Konfirmasi Transaksi
        </button>
        {alasan ? (
          <p id="br-hasil-alasan" className="br-alasan">
            {alasan}
          </p>
        ) : null}
        <button type="button" className="br-tombol" disabled={mengirim} onClick={onTutup}>
          Tutup Transaksi
        </button>
        <button type="button" className="br-tombol br-tombol-pink" disabled={mengirim || terkonfirmasi} onClick={onHapus}>
          Hapus Transaksi
        </button>
        {info ? (
          <p className="br-info" role="status">
            {info}
          </p>
        ) : null}
        {pesan ? (
          <p className="br-galat" role="alert">
            {pesan}
          </p>
        ) : null}
      </div>
      <Tautan ke={tujuan} className="br-hasil-detail">
        Ketuk untuk melihat detail transaksi
      </Tautan>
    </section>
  )
}
