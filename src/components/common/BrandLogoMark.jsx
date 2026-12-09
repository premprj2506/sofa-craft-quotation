export default function BrandLogoMark({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="scLogoBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#032623" />
          <stop offset="52%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#0d9488" />
        </linearGradient>
        <radialGradient id="scLogoGlow" cx="50%" cy="44%" r="46%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="scGoldGrad" x1="14" y1="14" x2="50" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id="scCushionGrad" x1="32" y1="20" x2="32" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#a7f3d0" />
        </linearGradient>
      </defs>

      {/* Studio Emerald Squircle Backdrop */}
      <rect width="64" height="64" rx="16" fill="url(#scLogoBg)" />
      <rect width="64" height="64" rx="16" fill="url(#scLogoGlow)" />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="13.5"
        stroke="url(#scGoldGrad)"
        strokeOpacity="0.32"
        strokeWidth="0.9"
      />

      {/* Clean Architectural Gold Halo Arch */}
      <path
        d="M14.5 29.5 C14.5 14.5, 49.5 14.5, 49.5 29.5"
        stroke="url(#scGoldGrad)"
        strokeOpacity="0.82"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Channel-Tufted Backrest Cushion */}
      <rect x="16.5" y="21" width="31" height="13.5" rx="5.5" fill="url(#scCushionGrad)" />
      <line x1="26.8" y1="23.2" x2="26.8" y2="32.8" stroke="#065f46" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round" />
      <line x1="37.2" y1="23.2" x2="37.2" y2="32.8" stroke="#065f46" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round" />

      {/* Crisp Tailored Seat Deck */}
      <rect x="14.5" y="34" width="35" height="9.2" rx="3.2" fill="#ffffff" />

      {/* Sculpted Armrests with Subtle Inner Seam */}
      <rect x="9.5" y="27" width="7.8" height="17" rx="3.9" fill="#ffffff" />
      <rect x="46.7" y="27" width="7.8" height="17" rx="3.9" fill="#ffffff" />
      <line x1="17.5" y1="30.5" x2="17.5" y2="42" stroke="#065f46" strokeOpacity="0.14" strokeWidth="0.9" strokeLinecap="round" />
      <line x1="46.5" y1="30.5" x2="46.5" y2="42" stroke="#065f46" strokeOpacity="0.14" strokeWidth="0.9" strokeLinecap="round" />

      {/* Champagne Gold Base Plinth & Tapered Mid-Century Legs */}
      <rect x="12" y="43.8" width="40" height="2.2" rx="1.1" fill="url(#scGoldGrad)" />
      <path d="M16.2 46 L19.4 46 L18 51.2 L15 51.2 Z" fill="#fde68a" />
      <path d="M44.6 46 L47.8 46 L49 51.2 L46 51.2 Z" fill="#fde68a" />
    </svg>
  );
}
