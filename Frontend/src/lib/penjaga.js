import { langkahOnboarding } from '../services/auth.js'

export function tentukanTujuan(rute, definisi, sesi, warung) {
  if (!definisi) return null
  if (definisi.akses === 'tamu' && sesi) return warung.onboardingSelesai ? '/beranda' : langkahOnboarding(warung)
  if (definisi.akses !== 'publik' && definisi.akses !== 'tamu' && !sesi) return '/masuk'
  if (definisi.akses === 'app' && !warung.onboardingSelesai) return langkahOnboarding(warung)
  if (rute.startsWith('/onboarding') && warung.onboardingSelesai) return '/beranda'
  return null
}
