/** Static isometric illustration: shown before the 3D chunk loads, without WebGL, or with reduced motion. */
export function IslandFallback({ level, done }: { level: number; done: number }) {
  const cubes: { x: number; y: number; top: string }[] = []
  const r = 2 + level
  for (let i = -r; i <= r; i++) {
    for (let j = -r; j <= r; j++) {
      if (Math.abs(i) + Math.abs(j) > r + 1) continue
      cubes.push({ x: (i - j) * 22, y: (i + j) * 11, top: (i + j) % 5 === 0 && level > 0 ? 'var(--road)' : 'var(--grass-top)' })
    }
  }
  cubes.sort((a, b) => a.y - b.y)
  return (
    <svg viewBox="-200 -120 400 260" className="h-full w-full" role="img" aria-label={`Hòn đảo cấp ${level + 1}, ${done} công trình đã mở`}>
      {cubes.map((c, k) => (
        <g key={k} transform={`translate(${c.x} ${c.y})`}>
          <polygon points="0,-11 22,0 0,11 -22,0" fill={c.top} />
          <polygon points="-22,0 0,11 0,25 -22,14" fill="var(--grass-side)" />
          <polygon points="22,0 0,11 0,25 22,14" fill="var(--dirt)" />
        </g>
      ))}
      {Array.from({ length: done }).map((_, k) => (
        <g key={'b' + k} transform={`translate(${-60 + k * 30} ${-30 + (k % 2) * 20})`}>
          <polygon points="0,-40 12,-34 12,0 0,6" fill="var(--surface-3)" />
          <polygon points="0,-40 -12,-34 -12,0 0,6" fill="var(--line-strong)" />
          <polygon points="0,-46 12,-40 0,-34 -12,-40" fill="var(--roof)" />
        </g>
      ))}
    </svg>
  )
}
