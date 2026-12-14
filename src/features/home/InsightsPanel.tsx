import { ArrowRight, Award, Lock, TrendingDown } from 'lucide-react'
import { Card, SectionTitle } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { chapterLabel } from '../../data/chapters'
import { QUESTION_BY_ID } from '../../data/catalog'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import type { useOverview } from './useOverview'

type Overview = ReturnType<typeof useOverview>

export function Achievements({ items }: { items: Overview['achievements'] }) {
  return (
    <Card>
      <SectionTitle eyebrow="Huy hiệu" title="Thành tích" />
      <ul className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((a) => (
          <li
            key={a.id}
            className={cn('rounded-xl border p-3 transition', a.unlocked ? 'border-good-line bg-good-bg' : 'border-line bg-surface-2 opacity-75')}
            aria-label={`${a.title}: ${a.unlocked ? 'đã đạt' : `${a.current}/${a.target}`}`}
          >
            <div className="mb-1 flex items-center gap-2">
              {a.unlocked ? <Award size={18} className="text-sign-deep" aria-hidden /> : <Lock size={16} className="text-ink-faint" aria-hidden />}
              <span className={cn('text-sm font-bold', a.unlocked ? 'text-ink' : 'text-ink-soft')}>{a.title}</span>
            </div>
            <p className="mb-2 text-xs text-ink-soft">{a.description}</p>
            {!a.unlocked && (
              <>
                <ProgressBar size="sm" value={a.current} max={a.target} label={a.title} tone="sign" />
                <p className="mt-1 text-right font-mono text-[11px] text-ink-faint">
                  {a.current}/{a.target}
                </p>
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Improve({ weakChapters, weakQuestions }: Pick<Overview, 'weakChapters' | 'weakQuestions'>) {
  return (
    <Card>
      <SectionTitle eyebrow="Gợi ý" title="Cần cải thiện" />
      {weakChapters.length === 0 && weakQuestions.length === 0 ? (
        <p className="text-sm text-ink-soft">Làm vài bài để app biết bạn yếu ở đâu nhé.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {weakChapters.map((c) => (
            <li key={c.chapter.id}>
              <a href={href('/quiz', { mode: 'chapter', chapter: c.chapter.id })} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-surface-2">
                <TrendingDown size={16} className="text-bad" aria-hidden />
                <span className="flex-1 text-sm">
                  <strong>{chapterLabel(c.chapter.id)}</strong> — {Math.round(c.score)} điểm
                </span>
                <ArrowRight size={16} className="text-ink-faint" aria-hidden />
              </a>
            </li>
          ))}
          {weakQuestions.map((w) => {
            const q = QUESTION_BY_ID.get(w.id)
            if (!q) return null
            return (
              <li key={w.id}>
                <a href={href('/quiz', { mode: 'wrong' })} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-surface-2">
                  <span className="rounded-md bg-bad-bg px-1.5 py-0.5 font-mono text-xs font-bold text-bad">×{w.misses}</span>
                  <span className="line-clamp-1 flex-1 text-sm">{q.question}</span>
                  <ArrowRight size={16} className="text-ink-faint" aria-hidden />
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
