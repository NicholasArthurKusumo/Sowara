const BENTUK = {
  mikrofon: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  'mikrofon-mati': (
    <>
      <path d="M9 9v2a3 3 0 0 0 5 2.2M15 9.5V6a3 3 0 0 0-5.7-1.3" />
      <path d="M5 11a7 7 0 0 0 11.2 5.6M19 11a7 7 0 0 1-.4 2.3M12 18v3M3 3l18 18" />
    </>
  ),
  barang: (
    <>
      <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" />
      <path d="m3 7.5 9 4.5 9-4.5M12 12v9" />
    </>
  ),
  analisa: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  atur: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  keluar: <path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />,
  jam: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  peringatan: (
    <>
      <path d="M12 3 2 20h20z" />
      <path d="M12 10v4M12 17.5v.01" />
    </>
  ),
  centang: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  tutup: <path d="M6 6l12 12M18 6 6 18" />,
  tambah: <path d="M12 5v14M5 12h14" />,
  mata: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'mata-mati': (
    <>
      <path d="M10.6 5.1A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 7 10 7a9.5 9.5 0 0 0 4.4-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </>
  ),
  unduh: <path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" />,
  hapus: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </>
  ),
  ubah: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  gembok: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  pengguna: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  surel: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  toko: (
    <>
      <path d="M4 9 5.5 4h13L20 9M4 9h16M4 9v11h16V9" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  lokasi: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  cari: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  pemuat: <path d="M12 3a9 9 0 1 0 9 9" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5v.01" />
    </>
  ),
}

export default function Ikon({ nama, ukuran = 20, className = '', ...sisa }) {
  return (
    <svg
      className={`ikon ${className}`.trim()}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      {...sisa}
    >
      {BENTUK[nama]}
    </svg>
  )
}
