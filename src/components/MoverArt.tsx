export default function MoverArt() {
  return (
    <svg viewBox="0 0 320 300" aria-hidden="true" className="mover-art mx-auto w-56 shrink-0 md:mx-0 md:w-64">
      <defs>
        <clipPath id="mover-slot"><rect x="0" y="0" width="320" height="212" /></clipPath>
        <clipPath id="mover-picture"><rect x="82" y="32" width="156" height="136" rx="10" /></clipPath>
      </defs>
      <g clipPath="url(#mover-slot)">
        <g className="mover-photo">
          <rect x="70" y="20" width="180" height="180" rx="16" fill="var(--color-eye)" />
          <g clipPath="url(#mover-picture)">
            <rect x="82" y="32" width="156" height="136" fill="var(--mover-sky)" />
            <circle cx="204" cy="66" r="16" fill="var(--mover-sun)" />
            <path d="M70 168 L132 86 L176 142 L198 114 L250 168Z" fill="var(--mover-hill)" />
          </g>
        </g>
      </g>
      <rect x="40" y="206" width="240" height="76" rx="20" fill="var(--color-accent)" />
      <rect x="64" y="250" width="92" height="9" rx="4.5" fill="var(--color-surface)" opacity="0.5" />
      <circle className="mover-light" cx="250" cy="254" r="9" fill="var(--mover-light)" />
    </svg>
  )
}
