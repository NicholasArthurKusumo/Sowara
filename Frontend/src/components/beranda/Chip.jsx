import { useState } from 'react'
import { Tautan } from '../../lib/router.jsx'

const KUNCI_NANTI = 'sowara.v1.chip-nanti'

function sudahNanti() {
  try {
    return window.sessionStorage.getItem(KUNCI_NANTI) === '1'
  } catch {
    return false
  }
}

export default function Chip({ habis, belum, onSekarang }) {
  const [nanti, setNanti] = useState(sudahNanti)

  function tunda() {
    setNanti(true)
    try {
      window.sessionStorage.setItem(KUNCI_NANTI, '1')
    } catch {
      return
    }
  }

  return (
    <div className="br-chips">
      <div className="br-chip" data-pink={habis}>
        <p>{habis ? 'Ada barang yang sudah habis stoknya' : 'Stok Barang mu aman'}</p>
        <Tautan ke="/barang" className="br-chip-tombol">
          Lihat Stok Barang
        </Tautan>
      </div>
      {belum > 0 && nanti ? null : (
        <div className="br-chip br-chip-transaksi" data-pink={belum > 0}>
          <p>Kamu Punya {belum} Transaksi yang belum di konfirmasi</p>
          {belum > 0 ? (
            <div className="br-chip-aksi">
              <button type="button" className="br-chip-tombol" onClick={onSekarang}>
                Konfirmasi Sekarang
              </button>
              <button type="button" className="br-chip-tombol" onClick={tunda}>
                Nanti Saja
              </button>
            </div>
          ) : (
            <Tautan ke="/detail-harian" className="br-chip-tombol">
              Lihat Transaksi hari ini
            </Tautan>
          )}
        </div>
      )}
    </div>
  )
}
