import { clamp, formatScore } from '../../lib/numbers'

/** Vertical 0–10 ruler with the pass line at 5 and a marker for the score. */
export function ScoreScale({ score }: { score: number }) {
  const s = clamp(score, 0, 10)
  const ticks = [10, 8, 6, 5, 4, 2, 0]
  return (
    <div className="relative h-56 w-24 select-none" aria-label={`Thang điểm: ${formatScore(s)} trên 10`} role="img">
      <div className="absolute left-10 top-0 h-full w-3 overflow-hidden rounded-full bg-surface-3">
        <div
          className="absolute bottom-0 w-full rounded-full bg-gradient-to-t from-[var(--accent-to)] to-[var(--accent-from)] transition-[height] duration-700"
          style={{ height: `${s * 10}%` }}
        />
      </div>
      {ticks.map((t) => (
        <div key={t} className="absolute left-0 flex w-full items-center" style={{ bottom: `calc(${t * 10}% - 7px)` }}>
          <span className="w-7 text-right font-mono text-[11px] text-ink-faint">{t}</span>
          {t === 5 && (
            <span data-testid="pass-line" className="absolute left-8 flex items-center gap-1">
              <span className="h-0.5 w-7 bg-sign-deep" />
              <span className="rounded bg-sign px-1 text-[10px] font-bold text-[#2b2000]">Đạt 50</span>
            </span>
          )}
        </div>
      ))}
      <div
        data-testid="score-marker"
        className="absolute left-[34px] h-6 w-6 rounded-md border-2 border-surface bg-grass-deep shadow transition-[bottom] duration-700"
        style={{ bottom: `calc(${s * 10}% - 12px)` }}
      />
    </div>
  )
}
