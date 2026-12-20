import { useId } from 'react'

export default function MicFallback() {
  const id = useId()
  const badan = `${id}badan`
  const perak = `${id}perak`
  const krom = `${id}krom`
  return (
    <svg
      className="mic-svg"
      viewBox="0 0 160 400"
      role="img"
      aria-label="Ilustrasi tiga dimensi mikrofon Sowara"
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <linearGradient id={badan} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#050506" />
          <stop offset="0.28" stopColor="#4A4D52" />
          <stop offset="0.42" stopColor="#17181A" />
          <stop offset="0.82" stopColor="#0B0C0D" />
          <stop offset="1" stopColor="#2C2E31" />
        </linearGradient>
        <radialGradient id={perak} cx="0.35" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.3" stopColor="#C9CED3" />
          <stop offset="0.75" stopColor="#7B8187" />
          <stop offset="1" stopColor="#3F4449" />
        </radialGradient>
        <linearGradient id={krom} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1B1E21" />
          <stop offset="0.3" stopColor="#AEB4BA" />
          <stop offset="0.5" stopColor="#3A3F44" />
          <stop offset="1" stopColor="#1B1E21" />
        </linearGradient>
      </defs>
      <ellipse cx="88" cy="388" rx="68" ry="8" fill="rgba(3,24,16,0.55)" />
      <ellipse cx="80" cy="378" rx="58" ry="13" fill="#08090A" />
      <ellipse cx="80" cy="371" rx="58" ry="13" fill={`url(#${badan})`} />
      <ellipse cx="80" cy="370" rx="54" ry="10" fill="none" stroke={`url(#${krom})`} strokeWidth="2.5" />
      <path d="M86 205 C112 232 106 278 84 298" fill="none" stroke="#111214" strokeWidth="4" strokeLinecap="round" />
      <rect x="73" y="212" width="14" height="156" fill={`url(#${badan})`} />
      <rect x="69" y="246" width="22" height="9" rx="3" fill={`url(#${krom})`} />
      <rect x="64" y="180" width="32" height="34" rx="5" fill={`url(#${badan})`} />
      <rect x="63" y="208" width="34" height="8" rx="3" fill={`url(#${krom})`} />
      <path d="M57 74 H103 L98 182 H62 Z" fill={`url(#${badan})`} />
      <rect x="69" y="88" width="3" height="82" rx="1.5" fill="#FFFFFF" opacity="0.22" />
      <rect x="61" y="176" width="38" height="9" rx="3" fill={`url(#${krom})`} />
      <circle cx="80" cy="48" r="32" fill={`url(#${perak})`} />
      <g fill="none" stroke="#4B5157" strokeWidth="1" opacity="0.7">
        <ellipse cx="80" cy="48" rx="32" ry="10" />
        <ellipse cx="80" cy="48" rx="32" ry="22" />
        <ellipse cx="80" cy="48" rx="11" ry="32" />
        <ellipse cx="80" cy="48" rx="22" ry="32" />
      </g>
      <ellipse cx="68" cy="33" rx="8" ry="5" fill="#FFFFFF" opacity="0.75" transform="rotate(-35 68 33)" />
      <rect x="55" y="72" width="50" height="11" rx="4" fill={`url(#${krom})`} />
    </svg>
  )
}
