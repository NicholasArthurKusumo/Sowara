export function terapkanRingan() {
  const params = new URLSearchParams(window.location.search)
  const memori = navigator.deviceMemory
  const hemat = navigator.connection?.saveData === true
  const transparan = window.matchMedia?.(
    '(prefers-reduced-transparency: reduce)',
  ).matches
  const ringan =
    params.get('ringan') === '1' ||
    (typeof memori === 'number' && memori <= 4) ||
    hemat ||
    transparan
  const html = document.documentElement
  if (ringan) html.setAttribute('data-ringan', '')
  const chromium = navigator.userAgentData?.brands?.some(
    (b) => b.brand === 'Chromium',
  )
  if (chromium && !ringan) html.setAttribute('data-refraksi', '')
}

export function gerakDikurangi() {
  return (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.hasAttribute('data-ringan')
  )
}
