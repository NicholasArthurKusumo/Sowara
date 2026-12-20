import { bolehGerak } from './gerak.js'

let pengamat = null

function buatPengamat() {
  return new IntersectionObserver((daftar) => {
    daftar.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return
      target.removeAttribute('data-tunggu')
      pengamat.unobserve(target)
    })
  })
}

export function amatiSekali(el) {
  if (!el || !bolehGerak() || typeof IntersectionObserver === 'undefined') return undefined
  pengamat ??= buatPengamat()
  el.setAttribute('data-tunggu', '')
  pengamat.observe(el)
  return () => pengamat.unobserve(el)
}
