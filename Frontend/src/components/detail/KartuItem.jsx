import { formatAngka, formatRupiah, uraiAngka } from '../../lib/format.js'
import Bergulir from '../ui/Bergulir.jsx'
import { fotoBarang } from '../../lib/fotoBarang.js'
import { infoKatalog } from '../../lib/infoKatalog.js'
import { alasanItem, geserJumlah, labelJenis, namaItem, nilaiItem, satuanBeda, yakinItem } from '../../lib/transaksiAturan.js'

function teksNilai(item, barang, diam) {
  const nilai = nilaiItem(item, barang)
  if (nilai !== null) {
    return (
      <span>
        {nilai < 0 ? '-' : '+'} <Bergulir nilai={Math.abs(nilai)} kunci={`item-${item.uid}`} format={formatRupiah} diam={diam} />
      </span>
    )
  }
  const cocok = barang.find((b) => b.id === item.barangId)
  if (item.jenis === 'masuk' && cocok && (cocok.hargaBeli ?? null) === null) return 'Harga beli belum diisi'
  if (!item.jenis) return 'Pilih jenis untuk melihat uang'
  if (satuanBeda(item, barang)) return 'Menunggu satuan disamakan'
  return 'Belum bisa dihitung'
}

export default function KartuItem({ item, barang, terkunci, sibuk, onUbah, onGanti, onHapus, keluar, diam }) {
  const nama = namaItem(item)
  const cocok = barang.find((b) => b.id === item.barangId)
  const { kategori } = infoKatalog(item.barangNama)
  const foto = fotoBarang(item.barangNama)?.thumb
  const beda = satuanBeda(item, barang)
  const satuan = item.satuan || cocok?.satuan || ''
  const yakin = yakinItem(item, barang)
  const alasan = alasanItem(item, barang)
  const kenal = Boolean(item.barangId)
  const mati = terkunci || sibuk

  function aturJumlah(jumlah) {
    if (!(jumlah > 0) || jumlah > 1_000_000 || jumlah === item.jumlah) return
    onUbah(item, beda ? { jumlah, satuan: beda, satuanBawaan: false } : { jumlah })
  }

  return (
    <li className="rinci-item" data-kenal={kenal} data-keluar={keluar ? '' : undefined}>
      <div className="rinci-foto">
        {foto ? <img src={foto} alt="" /> : <span aria-hidden="true">{nama.slice(0, 1).toUpperCase()}</span>}
      </div>
      <div className="rinci-info">
        {kategori.length ? (
          <p className="rinci-kategori">
            {kategori.map((k) => (
              <span key={k}>{k}</span>
            ))}
          </p>
        ) : null}
        <h3>{nama}</h3>
        <p className="rinci-uang">
          <img src="/assets/detail/uang.svg" alt="Uang" />
          {teksNilai(item, barang, diam)}
        </p>
        <p className="rinci-status">
          <span className="br-lencana" data-yakin={yakin}>
            {yakin ? 'Yakin' : 'Ragu'}
          </span>
          {!yakin && alasan.length ? <span>{alasan.join('; ')}</span> : null}
          {!yakin && !kenal && !alasan.length ? <span>barang belum dikenali</span> : null}
        </p>
      </div>
      <div className="rinci-tengah">
        {terkunci ? (
          <>
            <p className="rinci-jumlah-tetap">
              {formatAngka(item.jumlah)} {satuan}
            </p>
            <p className="br-jenis">{labelJenis(item.jenis)}</p>
          </>
        ) : (
          <>
            <div className="rinci-stepper">
              <button
                type="button"
                aria-label={`Kurangi jumlah ${nama}`}
                disabled={mati || geserJumlah(item.jumlah, satuan, -1) === item.jumlah}
                onClick={() => aturJumlah(geserJumlah(item.jumlah, satuan, -1))}
              >
                -
              </button>
              <input
                key={item.jumlah}
                aria-label={`Jumlah ${nama}`}
                inputMode="decimal"
                disabled={mati}
                defaultValue={item.jumlah === null ? '' : String(item.jumlah).replace('.', ',')}
                onBlur={(e) => {
                  const angka = uraiAngka(e.target.value)
                  if (angka > 0) aturJumlah(angka)
                  else e.target.value = item.jumlah === null ? '' : String(item.jumlah).replace('.', ',')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.target.blur()
                }}
              />
              <button
                type="button"
                aria-label={`Tambah jumlah ${nama}`}
                disabled={mati}
                onClick={() => aturJumlah(geserJumlah(item.jumlah, satuan, 1))}
              >
                +
              </button>
              <span>{satuan}</span>
            </div>
            {beda ? (
              <button
                type="button"
                className="rinci-satuan"
                disabled={mati}
                onClick={() => onUbah(item, { satuan: beda, satuanBawaan: false })}
              >
                Satuan beda: ubah ke {beda}
              </button>
            ) : null}
            <select
              aria-label={`Jenis transaksi ${nama}`}
              value={item.jenis ?? ''}
              disabled={mati}
              onChange={(e) => onUbah(item, { jenis: e.target.value })}
            >
              <option value="" disabled>
                Pilih jenis
              </option>
              <option value="masuk">Barang Masuk</option>
              <option value="terjual">Barang Keluar</option>
            </select>
          </>
        )}
      </div>
      {terkunci ? null : (
        <div className="rinci-aksi">
          <button type="button" className="rinci-tombol rinci-tombol-gelap" disabled={sibuk} onClick={() => onGanti(item)}>
            <img src="/assets/detail/ganti.svg" alt="" />
            {kenal ? 'Ganti Item' : 'Pilih Barang'}
          </button>
          <button type="button" className="rinci-tombol" disabled={sibuk} onClick={() => onHapus(item)}>
            <img src="/assets/detail/hapus.svg" alt="" />
            Hapus
          </button>
        </div>
      )}
    </li>
  )
}
