import { useEffect, useState } from 'react'
import { jepit } from './gulir.js'

const TAMPIL_KARTU = [0.2, 0.45, 0.7]
const SAPUAN_PENUH = 0.65
const SAPUAN_PUDAR = 0.7
const LAMA_BATANG = 0.5
const LANGKAH_LABEL = 0.65
const LAMA_GESER = 0.5
const RUANG_TUMPUKAN = 270

export default function useEfekLanding(akarRef, gerakAktif, lebar, sempit) {
  const [muatSatuLayar, setMuatSatuLayar] = useState(true)
  const [jumlahKartu, setJumlahKartu] = useState(0)
  const lapis = gerakAktif && lebar && muatSatuLayar
  const [muatTumpuk, setMuatTumpuk] = useState(false)
  const tumpuk = gerakAktif && sempit && muatTumpuk

  useEffect(() => {
    const akar = akarRef.current
    if (!akar || !gerakAktif || !sempit) return undefined
    const bagian = akar.querySelector('#kenapa-sowara')
    const ukur = () => {
      const patok = document.createElement('div')
      patok.style.cssText = 'position:fixed;top:0;height:100svh;visibility:hidden;pointer-events:none'
      akar.appendChild(patok)
      const layar = patok.offsetHeight
      patok.remove()
      const jarak = Math.min(80, Math.max(32, layar * 0.06))
      const teks = bagian.querySelector('h2').offsetHeight + bagian.querySelector('p').offsetHeight
      const sisa = layar - akar.querySelector('header').offsetHeight - 2 * jarak - teks - 16
      setMuatTumpuk(sisa >= RUANG_TUMPUKAN)
    }
    ukur()
    document.fonts.ready.then(ukur)
    window.addEventListener('resize', ukur)
    return () => window.removeEventListener('resize', ukur)
  }, [akarRef, gerakAktif, sempit])

  useEffect(() => {
    const akar = akarRef.current
    if (!akar || !gerakAktif || !lebar) return undefined
    const lembar = [...akar.querySelectorAll('.lembar')]
    const kepala = akar.querySelector('header')
    const ukur = () => {
      const tinggi = window.innerHeight - kepala.offsetHeight
      setMuatSatuLayar(lembar.every((l) => l.offsetHeight <= tinggi + 1))
    }
    const pengamat = new ResizeObserver(ukur)
    lembar.forEach((l) => pengamat.observe(l))
    let bingkai = 0
    const ulang = () => {
      setMuatSatuLayar(true)
      window.cancelAnimationFrame(bingkai)
      bingkai = window.requestAnimationFrame(() => {
        bingkai = window.requestAnimationFrame(ukur)
      })
    }
    window.addEventListener('resize', ulang)
    return () => {
      pengamat.disconnect()
      window.removeEventListener('resize', ulang)
      window.cancelAnimationFrame(bingkai)
    }
  }, [akarRef, gerakAktif, lebar])

  useEffect(() => {
    const akar = akarRef.current
    if (!akar || !gerakAktif) return undefined
    let urutan = 0
    let waktu = 0
    const pengamat = new IntersectionObserver(
      (entri) => {
        const kini = performance.now()
        if (kini - waktu > 120) urutan = 0
        waktu = kini
        entri.forEach((e) => {
          if (!e.isIntersecting) return
          e.target.style.transitionDelay = e.target.classList.contains('naik') ? '0ms' : `${urutan++ * 120}ms`
          e.target.setAttribute('data-masuk', '')
          pengamat.unobserve(e.target)
        })
      },
      { threshold: 0.1 },
    )
    akar.querySelectorAll('.tahap, .naik').forEach((el) => pengamat.observe(el))
    return () => pengamat.disconnect()
  }, [akarRef, gerakAktif, lapis])

  useEffect(() => {
    const akar = akarRef.current
    if (!akar || !gerakAktif) return undefined
    const lapisan = [...akar.querySelectorAll('.lapis')]
    const lembar = lapisan.map((l) => l.querySelector('.lembar'))
    const kepala = akar.querySelector('header')
    const cara = akar.querySelector('#judul-cara-kerja').closest('.lembar')
    const coretan = [...akar.querySelectorAll('.coretan')]
    let bingkai = 0
    let terbuka = false

    const sapu = (maju) => {
      const sapuan = akar.querySelector('.sapuan')
      if (!sapuan) return
      const aktif = maju > 0 && maju < 1
      sapuan.style.visibility = aktif ? 'visible' : 'hidden'
      sapuan.style.opacity = (1 - jepit((maju - SAPUAN_PUDAR) / (1 - SAPUAN_PUDAR))).toFixed(3)
      const tumbuh = jepit(maju / SAPUAN_PENUH)
      const batang = sapuan.children
      for (let i = 0; i < batang.length; i += 1) {
        const mulai = (i / Math.max(1, batang.length - 1)) * (1 - LAMA_BATANG)
        batang[i].style.transform = `rotate(-45deg) scaleY(${jepit((tumbuh - mulai) / LAMA_BATANG).toFixed(3)})`
      }
    }

    const buka = (nilai) => {
      if (nilai === terbuka) return
      terbuka = nilai
      lapisan[2].querySelectorAll('.tahap').forEach((el, i) => {
        el.style.transitionDelay = nilai ? `${i * 120}ms` : '0ms'
      })
      lapisan[2].toggleAttribute('data-buka', nilai)
    }

    const warnaiKepala = (majuSapuan) => {
      const garis = kepala.offsetHeight + 2
      const kotak = lapisan[1].getBoundingClientRect()
      const bawahNavbar = lapis ? majuSapuan < SAPUAN_PENUH : kotak.bottom > garis
      kepala.toggleAttribute('data-hijau', kotak.top <= garis && bawahNavbar)
    }

    const geserLabel = (langkah) => {
      lapisan[2].querySelectorAll('.label-harga').forEach((el, i) => {
        el.style.setProperty('--masuk', ((1 - jepit((langkah - i) / LAMA_GESER)) ** 3).toFixed(4))
      })
    }

    const hitung = () => {
      bingkai = 0
      const layar = window.innerHeight
      const nav = lapis ? kepala.offsetHeight : 0
      const tinggi = layar - nav

      const majuSapuan = lapis ? (nav - lapisan[2].getBoundingClientRect().top) / tinggi : 0

      warnaiKepala(majuSapuan)

      if (tumpuk) {
        const kotak = lapisan[2].getBoundingClientRect()
        const jarakLangkah = (kotak.height - lembar[2].offsetHeight) / 4
        geserLabel((kepala.offsetHeight - kotak.top) / Math.max(1, jarakLangkah))
      }

      if (lapis) {
        geserLabel(((majuSapuan - 1) * tinggi) / (layar * LANGKAH_LABEL))
        sapu(majuSapuan)
        buka(majuSapuan >= SAPUAN_PUDAR)
        lembar[2].style.setProperty('--tampil', majuSapuan >= SAPUAN_PENUH ? '1' : '0')
        lembar.forEach((l, i) => {
          const berikut = lapisan[i + 1]
          if (berikut && i !== 1) l.style.setProperty('--tutup', jepit(1 - (berikut.getBoundingClientRect().top - nav) / tinggi).toFixed(3))
          if (i === 1) l.style.setProperty('--sudut', jepit((lapisan[i].getBoundingClientRect().top - nav) / tinggi).toFixed(3))
          if (i === 3) l.style.setProperty('--miring', jepit((lapisan[i].getBoundingClientRect().top - nav) / tinggi).toFixed(3))
        })
        const kotak = lapisan[1].getBoundingClientRect()
        const maju = (nav - kotak.top) / Math.max(1, kotak.height - 2 * tinggi)
        setJumlahKartu(TAMPIL_KARTU.filter((t) => maju >= t).length)
        cara.style.setProperty('--merah', jepit(maju / TAMPIL_KARTU[2]).toFixed(3))
      } else {
        const atas = cara.getBoundingClientRect().top
        const kartu = cara.querySelector('li:last-child').getBoundingClientRect()
        const awal = layar * 0.5
        const akhir = Math.min(awal - 1, layar - (kartu.bottom - atas))
        cara.style.setProperty('--merah', jepit((awal - atas) / (awal - akhir)).toFixed(3))
      }

      coretan.forEach((c) => {
        const kotak = c.getBoundingClientRect()
        const bagian = c.closest('.lapis').getBoundingClientRect()
        let maju = lapis ? (layar - bagian.top) / tinggi : (layar - kotak.top) / (kotak.height + Math.min(layar * 0.2, 120))
        if (lapis && c.closest('.lapis') === lapisan[2]) maju = (majuSapuan - SAPUAN_PUDAR) / (1 - SAPUAN_PUDAR)
        if (lapis && c.closest('.lapis') === lapisan[3]) maju = (nav - bagian.top) / (layar * 0.3)
        const jalur = c.querySelector('path')
        if (jalur) jalur.style.strokeDashoffset = (1 - jepit(maju)).toFixed(3)
      })
    }
    const jadwalkan = () => {
      if (!bingkai) bingkai = window.requestAnimationFrame(hitung)
    }
    jadwalkan()
    window.addEventListener('scroll', jadwalkan, { passive: true })
    window.addEventListener('resize', jadwalkan)
    return () => {
      window.removeEventListener('scroll', jadwalkan)
      window.removeEventListener('resize', jadwalkan)
      window.cancelAnimationFrame(bingkai)
      buka(false)
      kepala.removeAttribute('data-hijau')
      lapisan[2].querySelectorAll('.label-harga').forEach((el) => el.style.removeProperty('--masuk'))
      lembar.forEach((l) => {
        l.style.removeProperty('--tutup')
        l.style.removeProperty('--sudut')
        l.style.removeProperty('--tampil')
        l.style.removeProperty('--miring')
      })
    }
  }, [akarRef, gerakAktif, lapis, tumpuk])

  return { lapis, tumpuk, jumlahKartu }
}
