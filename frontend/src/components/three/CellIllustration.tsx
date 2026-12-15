/** Static SVG stand-in for the 3D cell when WebGL is unavailable or disabled. */
export function CellIllustration({ level = 0.82, className }: { level?: number; className?: string }) {
  const top = 70 + (1 - level) * 300
  return (
    <svg viewBox="0 0 240 460" className={className} role="img" aria-label="Illustration of a cylindrical lithium-ion cell">
      <defs>
        <linearGradient id="can" x1="0" x2="1">
          <stop offset="0" stopColor="#0d1317" />
          <stop offset="0.35" stopColor="#2a363e" />
          <stop offset="0.55" stopColor="#141c22" />
          <stop offset="1" stopColor="#0b0f12" />
        </linearGradient>
        <linearGradient id="fill" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#00D5E8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#00D5E8" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="440" rx="90" ry="10" fill="#00D5E8" opacity="0.12" />
      <rect x="85" y="14" width="70" height="22" rx="6" fill="#aeb9bf" />
      <rect x="40" y="30" width="160" height="400" rx="26" fill="url(#can)" stroke="#ffffff22" />
      <rect x="132" y="70" width="22" height="300" rx="4" fill="#05080a" />
      <rect x="132" y={top} width="22" height={370 - top} rx="4" fill="url(#fill)" />
      <rect x="130" y={top - 2} width="26" height="3" rx="1.5" fill="#B8F36A" />
      <text x="96" y="230" fill="#F2F5F6" fontFamily="Sora Variable, sans-serif" fontSize="40" fontWeight="600" transform="rotate(-90 96 230)" textAnchor="middle">
        Li-ion
      </text>
    </svg>
  )
}
