export interface RadarDatum {
  label: string
  value: number
}

/** Plain-SVG radar, 0–100 on every axis. */
export function RadarChart({ data, size = 300 }: { data: RadarDatum[]; size?: number }) {
  const c = size / 2
  const r = size / 2 - 52
  const n = data.length
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2
    return [c + Math.cos(a) * r * (v / 100), c + Math.sin(a) * r * (v / 100)] as const
  }
  const poly = data.map((d, i) => pt(i, Math.max(2, d.value)).join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-[320px]" role="img" aria-label={'Điểm theo chương: ' + data.map((d) => `${d.label} ${Math.round(d.value)}`).join(', ')}>
      {[25, 50, 75, 100].map((g) => (
        <polygon key={g} points={data.map((_, i) => pt(i, g).join(',')).join(' ')} fill="none" stroke="var(--line)" strokeWidth={1} />
      ))}
      {data.map((_, i) => {
        const [x, y] = pt(i, 100)
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />
      })}
      <polygon points={poly} fill="color-mix(in srgb, var(--accent-to) 30%, transparent)" stroke="var(--accent-to)" strokeWidth={2.5} strokeLinejoin="round" />
      {data.map((d, i) => {
        const [x, y] = pt(i, Math.max(2, d.value))
        return <circle key={i} cx={x} cy={y} r={4} fill="var(--accent-side)" />
      })}
      {data.map((d, i) => {
        const [x, y] = pt(i, 128)
        return (
          <text key={d.label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight={700} fill="var(--ink-soft)">
            <tspan x={x}>{d.label}</tspan>
            <tspan x={x} dy={13} fill="var(--ink)" fontFamily="var(--font-mono)">
              {Math.round(d.value)}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}
