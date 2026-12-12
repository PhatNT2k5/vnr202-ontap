import { dayKey } from '../../lib/numbers'

export interface DayCount {
  key: string
  label: string
  count: number
}

export function lastDays(timestamps: number[], days = 14, now = Date.now()): DayCount[] {
  const counts = new Map<string, number>()
  for (const t of timestamps) counts.set(dayKey(t), (counts.get(dayKey(t)) ?? 0) + 1)
  const out: DayCount[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = dayKey(d.getTime())
    out.push({ key, label: `${d.getDate()}/${d.getMonth() + 1}`, count: counts.get(key) ?? 0 })
  }
  return out
}

export function ActivityChart({ days }: { days: DayCount[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <figure>
      <div className="flex h-36 items-end gap-1.5" role="img" aria-label={'Số câu đã làm 14 ngày qua: ' + days.map((d) => `${d.label}: ${d.count}`).join(', ')}>
        {days.map((d) => (
          <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            {d.count > 0 && <span className="font-mono text-[10px] text-ink-faint">{d.count}</span>}
            <div
              className="w-full rounded-t-md bg-gradient-to-t from-[var(--accent-to)] to-[var(--accent-from)] shadow-[inset_-3px_0_0_rgba(0,0,0,0.12)]"
              style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / max) * 100)}%`, opacity: d.count ? 1 : 0.25 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {days.map((d, i) => (
          <span key={d.key} className="flex-1 text-center font-mono text-[10px] text-ink-faint">
            {i % 2 === 0 ? d.label : ''}
          </span>
        ))}
      </div>
    </figure>
  )
}
