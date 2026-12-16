import DemoStatis from './DemoStatis.jsx'

const LANGKAH = [
  {
    judul: 'Ketuk mikrofon, lalu bicara',
    isi: 'Sebut barang dan jumlahnya, misalnya “tiga Indomie goreng, dua telur”. Sowara berhenti sendiri saat kamu diam sebentar.',
  },
  {
    judul: 'Cek di daftar Belum dikonfirmasi',
    isi: 'Setiap suara masuk ke antrean dulu. Yang Sowara ragukan ditaruh paling atas dengan tanda peringatan.',
  },
  {
    judul: 'Konfirmasi, stok ikut rapi',
    isi: 'Stok dan penjualan baru berubah setelah kamu menekan Konfirmasi. Hasilnya bisa diekspor ke Excel.',
  },
]

export default function CaraKerja({ aktif = 0, demo }) {
  return (
    <section id="cara-kerja" className="bagian bagian-foto" aria-labelledby="judul-cara-kerja">
      <h2 id="judul-cara-kerja" className="judul-bagian">
        Cara kerja
      </h2>
      <div className="cara-isi">
        <ol className="langkah">
          {LANGKAH.map((l, i) => (
            <li key={l.judul} className="langkah-baris" data-aktif={i === aktif ? '' : undefined}>
              <h3>{l.judul}</h3>
              <p>{l.isi}</p>
            </li>
          ))}
        </ol>
        <div
          className="panel-demo"
          role="group"
          aria-label="Contoh alur Sowara: bicara, cek antrean, konfirmasi"
        >
          <div className="panel-layar">{demo ?? <DemoStatis />}</div>
          <p className="panel-ket">Contoh tampilan</p>
        </div>
      </div>
    </section>
  )
}
