import { useRef } from 'react'
import { useStagger } from '../lib/useStatus.js'
import { Blok, BlokHapus, BlokKeluar, TombolPil } from '../components/pengaturan/BlokPengaturan.jsx'
import { useAksi } from '../components/pengaturan/useAksi.jsx'
import { aturPengaturan, efekMenyala as hitungEfekMenyala, gantiEfek, hitungCatatanLama, matikanSimpanSebulan, nyalakanSimpanSebulan } from '../services/pengaturan.js'
import { pengaturanStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

const URUTAN = '.pengaturan-kepala, .pengaturan-blok'

export default function Pengaturan() {
  const akar = useRef(null)
  useStagger(akar, URUTAN, 'layar')
  const pengaturan = useStore(pengaturanStore)
  const { buka, dialog } = useAksi()
  const efekMenyala = hitungEfekMenyala(pengaturan.efek)

  function ubahSimpan(event) {
    if (pengaturan.simpanSebulan) {
      matikanSimpanSebulan()
      return
    }
    if (hitungCatatanLama() > 0) {
      buka('simpan', event)
      return
    }
    nyalakanSimpanSebulan()
  }

  return (
    <div className="pengaturan" ref={akar}>
      <header className="pengaturan-kepala">
        <h1>Pengaturan</h1>
      </header>
      <div className="pengaturan-panel">
        <div className="pengaturan-kolom">
          <Blok judul="Matikan Efek" keterangan="Matikan efek supaya aplikasi lebih ringan.">
            <TombolPil ikon="efek" pink={!efekMenyala} onClick={gantiEfek}>
              {efekMenyala ? 'Matikan Efek' : 'Nyalakan Efek'}
            </TombolPil>
          </Blok>
          <Blok judul="Konfirmasi Otomatis" keterangan="Transaksi yang kami yakin akan langsung dikonfirmasi">
            <TombolPil
              ikon="daftar-centang"
              pink={pengaturan.konfirmasiOtomatis}
              onClick={() => aturPengaturan({ konfirmasiOtomatis: !pengaturan.konfirmasiOtomatis })}
            >
              {pengaturan.konfirmasiOtomatis ? 'Matikan Konfirmasi Otomatis' : 'Nyalakan Konfirmasi Otomatis'}
            </TombolPil>
          </Blok>
          <Blok judul="Simpan untuk 1 bulan" keterangan="Kami hanya menyimpan data transaksi 1 bulan terakhir">
            <TombolPil ikon="simpan" pink={pengaturan.simpanSebulan} onClick={ubahSimpan}>
              {pengaturan.simpanSebulan ? 'Matikan Simpan untuk 1 bulan' : 'Nyalakan Simpan untuk 1 bulan'}
            </TombolPil>
          </Blok>
        </div>
        <div className="pengaturan-kolom">
          <Blok judul="Ubah Data Warung" keterangan="Data warungmu salah? Perbaiki di sini">
            <TombolPil ikon="ubah-kotak" onClick={(e) => buka('ubah', e)}>
              Ubah Data Warung
            </TombolPil>
          </Blok>
          <BlokHapus onBuka={buka} />
          <BlokKeluar onBuka={buka} />
        </div>
      </div>
      {dialog}
    </div>
  )
}
