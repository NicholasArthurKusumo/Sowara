export const TUJUAN_KEMBALI = {
  '/coba': '/',
  '/masuk': '/coba',
  '/daftar': '/coba',
  '/onboarding/warung': '/daftar',
  '/onboarding/barang': '/onboarding/warung',
}

export function tujuanKembali(rute) {
  return TUJUAN_KEMBALI[rute] ?? '/'
}
