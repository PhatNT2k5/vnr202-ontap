export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <polygon points="32,6 58,20 32,34 6,20" fill="var(--grass-top)" />
      <polygon points="6,20 32,34 32,58 6,44" fill="var(--grass-side)" />
      <polygon points="58,20 32,34 32,58 58,44" fill="var(--dirt)" />
      <polygon points="6,20 32,34 32,38 6,24" fill="var(--grass-deep)" opacity="0.35" />
      <rect x="29" y="4" width="3" height="16" fill="var(--ink)" />
      <polygon points="32,4 44,8 32,12" fill="#e03a2f" />
    </svg>
  )
}
