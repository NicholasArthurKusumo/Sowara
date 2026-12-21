import { useEffect, useId, useRef, useState } from 'react'
import BackButton from '../components/ui/BackButton.jsx'
import Ikon from '../components/ui/Ikon.jsx'
import { GalatForm } from '../components/ui/Status.jsx'
import { BlokHapus, BlokKeluar } from '../components/pengaturan/BlokPengaturan.jsx'
import { useAksi } from '../components/pengaturan/useAksi.jsx'
import { pindah } from '../lib/router.jsx'
import { jalankanAman } from '../lib/status.js'
import { useStagger } from '../lib/useStatus.js'
import DialogAksi from '../components/pengaturan/DialogAksi.jsx'
import { akunAktif, akunBisaLihatSandi, akunButuhSandi, cekEmailBaru, cekSandiBaru, sandiTampilAkun, simpanWarung, ubahEmail, ubahNamaAkun, ubahPassword } from '../services/auth.js'
import { akunStore, sesiStore, warungStore } from '../store/index.js'
import { useStore } from '../store/buatStore.js'

function RuasEdit({
  label,
  nilai,
  jenis = 'teks',
  tampil,
  validasi,
  onSimpan,
  lindungi,
  pesanSukses,
  dikunci = false,
  keterangan,
  bisaLihat = false,
  nilaiLihat = null,
}) {
  const id = useId()
  const sandi = jenis === 'sandi'
  const [edit, setEdit] = useState(false)
  const [draf, setDraf] = useState('')
  const [galat, setGalat] = useState('')
  const [sukses, setSukses] = useState('')
  const [galatUmum, setGalatUmum] = useState(false)
  const [lihat, setLihat] = useState(false)
  const [terlihat, setTerlihat] = useState(false)
  const [infoSandi, setInfoSandi] = useState('')
  const isianRef = useRef(null)
  const tombolRef = useRef(null)
  const kembaliKeTombol = useRef(false)

  useEffect(() => {
    if (edit) isianRef.current?.focus()
    else if (kembaliKeTombol.current) {
      kembaliKeTombol.current = false
      tombolRef.current?.focus()
    }
  }, [edit])

  useEffect(() => {
    if (!terlihat) return undefined
    const id = setTimeout(() => setTerlihat(false), 30000)
    return () => clearTimeout(id)
  }, [terlihat])

  useEffect(() => {
    if (!infoSandi) return undefined
    const id = setTimeout(() => setInfoSandi(''), 6000)
    return () => clearTimeout(id)
  }, [infoSandi])

  function ubahLihat() {
    if (nilaiLihat === null) {
      setInfoSandi('Password lama tidak tersimpan. Ubah password sekali agar bisa dilihat.')
      return
    }
    setInfoSandi('')
    setTerlihat(!terlihat)
  }

  function mulai() {
    if (dikunci) return
    setDraf(sandi ? '' : nilai)
    setGalat('')
    setSukses('')
    setGalatUmum(false)
    setLihat(false)
    setTerlihat(false)
    setInfoSandi('')
    setEdit(true)
  }

  function tutupEdit() {
    kembaliKeTombol.current = true
    setEdit(false)
  }

  function simpan() {
    const bersih = sandi ? draf : draf.trim()
    const pesan = validasi ? validasi(bersih) : bersih ? '' : `${label} wajib diisi.`
    if (pesan) {
      setGalat(pesan)
      return
    }
    setGalat('')
    if (lindungi) {
      lindungi(bersih, {
        selesai: () => {
          setSukses(pesanSukses)
          tutupEdit()
        },
        batal: () => isianRef.current?.focus(),
        tanpaUbah: tutupEdit,
      })
      return
    }
    const hasil = jalankanAman(() => onSimpan(bersih))
    if (hasil.galat) {
      setGalatUmum(true)
      return
    }
    setSukses(pesanSukses)
    tutupEdit()
  }

  function tekan(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      simpan()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      tutupEdit()
    }
  }

  const kosong = !sandi && !nilai
  const pesan = galat || sukses || infoSandi || keterangan || ''

  return (
    <div className="dw-ruas">
      <div className="dw-baris">
        <h2 id={`${id}-label`}>{label}</h2>
        {dikunci ? null : (
          <button
            type="button"
            ref={tombolRef}
            className="dw-edit"
            aria-label={edit ? `Simpan ${label}` : `Ubah ${label}`}
            onClick={edit ? simpan : () => mulai()}
          >
            <Ikon nama={edit ? 'centang' : 'ubah-kotak'} ukuran={28} />
          </button>
        )}
      </div>
      {edit ? (
        <div className="dw-kotak">
          <input
            ref={isianRef}
            className="dw-kapsul dw-isian"
            type={sandi && !lihat ? 'password' : 'text'}
            inputMode={jenis === 'email' ? 'email' : undefined}
            autoComplete={sandi ? 'new-password' : 'off'}
            name={sandi ? 'sandi-baru' : undefined}
            placeholder={sandi ? 'Password baru' : undefined}
            aria-labelledby={`${id}-label`}
            aria-invalid={galat ? 'true' : undefined}
            aria-describedby={`${id}-pesan`}
            value={draf}
            onChange={(e) => setDraf(e.target.value)}
            onKeyDown={tekan}
          />
          {sandi ? (
            <button
              type="button"
              className="dw-mata"
              aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              aria-pressed={lihat}
              onClick={() => setLihat(!lihat)}
            >
              <Ikon nama={lihat ? 'mata-mati' : 'mata'} ukuran={28} />
            </button>
          ) : null}
        </div>
      ) : (
        <div className="dw-kotak">
          <p className="dw-kapsul dw-baca" data-kosong={kosong ? '' : undefined} data-aktif={dikunci ? undefined : ''} onClick={() => mulai()}>
            {sandi ? (
              terlihat && nilaiLihat !== null ? (
                <span className="dw-sandi-teks">{nilaiLihat}</span>
              ) : (
                <>
                  <span aria-hidden="true">••••••••</span>
                  <span className="sr-only">Password disembunyikan</span>
                </>
              )
            ) : (
              kosong ? 'Belum diisi' : (tampil ?? nilai)
            )}
          </p>
          {sandi && bisaLihat ? (
            <button
              type="button"
              className="dw-mata"
              aria-label={terlihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              aria-pressed={terlihat}
              onClick={ubahLihat}
            >
              <Ikon nama={terlihat ? 'mata-mati' : 'mata'} ukuran={28} />
            </button>
          ) : null}
        </div>
      )}
      <div id={`${id}-pesan`} className="dw-pesan" aria-live="polite" data-galat={galat ? '' : undefined}>
        {pesan}
      </div>
      {galatUmum ? <GalatForm onUlang={simpan} /> : null}
    </div>
  )
}

const URUTAN = '.pengaturan-kepala, .dw-ruas, .pengaturan-blok'

export default function DataWarung() {
  const akar = useRef(null)
  useStagger(akar, URUTAN, 'layar')
  const warung = useStore(warungStore)
  useStore(akunStore)
  useStore(sesiStore)
  const akun = akunAktif()
  const { buka, dialog } = useAksi()
  const [lindung, setLindung] = useState(null)
  const bisaUbahAkun = akunButuhSandi(akun)

  function lindungiEmail(bersih, penutup) {
    const surel = bersih.toLowerCase()
    if (surel === akun?.email) {
      penutup.tanpaUbah()
      return
    }
    setLindung({
      isi: 'Kamu akan mengubah email akunmu.',
      jalankan: async (sandi) => {
        const hasil = await ubahEmail({ emailBaru: surel, sandi })
        if (hasil.galat) throw new Error(hasil.galat.pesan)
      },
      ...penutup,
    })
  }

  function lindungiSandi(bersih, penutup) {
    setLindung({
      isi: 'Kamu akan mengubah password akunmu.',
      keteranganSandi: 'Masukkan password lamamu, bukan yang baru.',
      jalankan: async (sandi) => {
        const hasil = await ubahPassword({ sandiBaru: bersih, sandi })
        if (hasil.galat) throw new Error(hasil.galat.pesan)
      },
      ...penutup,
    })
  }

  function akhiri(callback) {
    setLindung(null)
    callback()
  }

  return (
    <div className="pengaturan pengaturan-warung" ref={akar}>
      <header className="pengaturan-kepala dw-kepala">
        <BackButton onKlik={() => pindah('/pengaturan')} />
        <h1>Data Warung</h1>
      </header>
      <div className="pengaturan-panel dw-panel">
        <RuasEdit
          label="Email"
          jenis="email"
          nilai={akun?.email ?? ''}
          validasi={cekEmailBaru}
          lindungi={lindungiEmail}
          pesanSukses="Email diperbarui."
          dikunci={!bisaUbahAkun}
        />
        <RuasEdit
          label="Nama Warung"
          nilai={warung.nama}
          pesanSukses="Nama Warung disimpan."
          onSimpan={(nama) => {
            simpanWarung({ nama })
            ubahNamaAkun(nama)
          }}
        />
        <RuasEdit
          label="Password"
          jenis="sandi"
          nilai=""
          validasi={cekSandiBaru}
          lindungi={lindungiSandi}
          pesanSukses="Password diperbarui."
          dikunci={!bisaUbahAkun}
          keterangan={bisaUbahAkun ? '' : 'Akun simulasi tidak bisa diubah.'}
          bisaLihat={akunBisaLihatSandi(akun)}
          nilaiLihat={sandiTampilAkun(akun)}
        />
        <RuasEdit
          label="Alamat Warung"
          nilai={warung.lokasi}
          pesanSukses="Alamat Warung disimpan."
          onSimpan={(lokasi) => simpanWarung({ lokasi })}
        />
        <BlokHapus onBuka={buka} />
        <BlokKeluar onBuka={buka} />
      </div>
      {dialog}
      {lindung ? (
        <DialogAksi
          butuhSandi
          isi={lindung.isi}
          keteranganSandi={lindung.keteranganSandi}
          onKonfirmasi={lindung.jalankan}
          onSelesai={() => akhiri(lindung.selesai)}
          onBatal={() => akhiri(lindung.batal)}
        />
      ) : null}
    </div>
  )
}
