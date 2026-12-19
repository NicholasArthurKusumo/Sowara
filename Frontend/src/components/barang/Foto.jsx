import { useEffect, useRef, useState } from 'react'

export function FotoBarang({ item, kelas = '' }) {
  const [gagal, setGagal] = useState(false)
  const [siap, setSiap] = useState(false)
  const gambar = useRef(null)

  useEffect(() => {
    if (gambar.current?.complete && gambar.current.naturalWidth > 0) setSiap(true)
  }, [item.foto])

  if (!item.foto || gagal) {
    return (
      <span className={`foto-kosong ${kelas}`.trim()} aria-hidden="true">
        {item.nama}
      </span>
    )
  }
  return (
    <img
      ref={gambar}
      className={kelas}
      src={item.foto}
      alt=""
      loading="lazy"
      data-memuat={siap ? undefined : ''}
      onLoad={() => setSiap(true)}
      onError={() => setGagal(true)}
    />
  )
}

export function FotoMerek({ merek, kelas = '' }) {
  const [gagal, setGagal] = useState(false)
  if (gagal) {
    return (
      <span className={`foto-kosong ${kelas}`.trim()} aria-hidden="true">
        {merek.nama.slice(0, 2).toUpperCase()}
      </span>
    )
  }
  return <img className={kelas} src={`/assets/merek/${merek.merekId}.png`} alt="" loading="lazy" onError={() => setGagal(true)} />
}
