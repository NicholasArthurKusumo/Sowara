import { useEffect } from 'react'

function setMeta(nama, isi, atribut = 'name') {
  let el = document.head.querySelector(`meta[${atribut}="${nama}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(atribut, nama)
    document.head.appendChild(el)
  }
  el.setAttribute('content', isi)
}

export function useHead({ judul, deskripsi, noindex = false }) {
  useEffect(() => {
    document.title = judul
    setMeta('description', deskripsi)
    setMeta('og:title', judul, 'property')
    setMeta('og:description', deskripsi, 'property')
    setMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow')
  }, [judul, deskripsi, noindex])
}
