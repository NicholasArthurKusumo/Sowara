import Ikon from '../ui/Ikon.jsx'

export default function DemoStatis() {
  return (
    <div className="demo-statis">
      <p className="demo-judul">Belum dikonfirmasi</p>
      <div className="demo-baris demo-ragu">
        <span className="demo-nama">
          <Ikon nama="peringatan" ukuran={18} />
          Telur
        </span>
        <span className="demo-jumlah angka">2</span>
        <span className="demo-ket">Cek dulu</span>
        <span className="demo-aksi" aria-hidden="true">
          <span className="tombol-contoh tombol-contoh-primer">Konfirmasi</span>
          <span className="tombol-contoh">Ubah</span>
          <span className="tombol-contoh">Hapus</span>
        </span>
      </div>
      <div className="demo-baris">
        <span className="demo-nama">Indomie goreng</span>
        <span className="demo-jumlah angka">3</span>
        <span className="demo-aksi" aria-hidden="true">
          <span className="tombol-contoh tombol-contoh-primer">Konfirmasi</span>
          <span className="tombol-contoh">Ubah</span>
          <span className="tombol-contoh">Hapus</span>
        </span>
      </div>
    </div>
  )
}
