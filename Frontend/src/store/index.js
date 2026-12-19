import { buatStore } from './buatStore.js'

export const akunStore = buatStore('akun', [])
export const sesiStore = buatStore('sesi', null)
export const warungStore = buatStore('warung', {
  nama: '',
  lokasi: '',
  onboardingSelesai: false,
})
export const barangStore = buatStore('barang', [])
export const antreanStore = buatStore('antrean', [])
export const penjualanStore = buatStore('penjualan', [])
export const masukStore = buatStore('masuk', [])
export const prediksiStore = buatStore('prediksi', [])
export const stokMerekStore = buatStore('stokmerek', [])
export const penyesuaianStore = buatStore('penyesuaian', [])
export const pengaturanStore = buatStore('pengaturan', {
  efek: 'otomatis',
  konfirmasiOtomatis: false,
  simpanSebulan: false,
})
