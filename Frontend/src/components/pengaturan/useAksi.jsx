import { useEffect, useRef, useState } from 'react'
import DialogAksi from './DialogAksi.jsx'
import { pindah } from '../../lib/router.jsx'
import { umumkan } from '../../lib/useStatus.js'
import { akunAktif, akunButuhSandi, keluar } from '../../services/auth.js'
import { hapusSemuaTransaksi } from '../../services/dataWarung.js'

const AKSI = {
  ubah: {
    isi: 'Kamu akan membuka layar Data Warung untuk mengubah nama dan alamat warungmu.',
    jalankan: () => pindah('/pengaturan/warung'),
  },
  hapus: {
    isi: 'Semua transaksi warungmu akan dihapus selamanya: antrean, transaksi yang sudah dikonfirmasi, dan riwayat penjualan. Barang, akun, dan jumlah stok tidak berubah. Stok tidak dikembalikan ke nol.',
    bahaya: true,
    pesanServer: true,
    sandi: () => akunButuhSandi(akunAktif()),
    jalankan: async () => {
      await hapusSemuaTransaksi()
      umumkan('Semua transaksi warungmu sudah dihapus.')
    },
  },
  keluar: {
    isi: 'Kamu akan keluar dari akun. Data warungmu tetap tersimpan.',
    jalankan: () => {
      keluar()
      pindah('/')
    },
  },
}

export function useAksi() {
  const [aktif, setAktif] = useState(null)
  const pemicu = useRef(null)

  function buka(nama, event) {
    pemicu.current = event?.currentTarget ?? null
    setAktif(nama)
  }

  function tutup() {
    setAktif(null)
  }

  useEffect(() => {
    if (aktif === null && pemicu.current) {
      pemicu.current.focus()
      pemicu.current = null
    }
  }, [aktif])

  const config = aktif ? AKSI[aktif] : null
  const dialog = config ? (
    <DialogAksi
      key={aktif}
      isi={config.isi}
      bahaya={config.bahaya}
      pesanServer={config.pesanServer}
      butuhSandi={config.sandi ? config.sandi() : false}
      onKonfirmasi={config.jalankan}
      onSelesai={tutup}
      onBatal={tutup}
    />
  ) : null

  return { buka, dialog }
}
