import { ClipboardCheck, Play, Timer } from 'lucide-react'
import { LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { EmptyState } from '../../design/components/EmptyState'
import { Pill } from '../../design/components/Pill'
import { ProgressBar } from '../../design/components/ProgressBar'
import { EXAMS, MIDTERM_SETS } from '../../data/catalog'
import { href, vtName } from '../../lib/router'
import { useProgress } from '../progress/store'
import { completedParts, nextPart } from '../quiz/partProgress'
import { PartLinks } from '../shared/PartLinks'

export function ExamsPage() {
  const stats = useProgress((s) => s.stats)
  const sessions = useProgress((s) => s.sessions)

  if (EXAMS.length === 0) return <EmptyState title="Chưa có đề nào" />

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">{EXAMS.length} đề FE</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Đề thi các kỳ</h1>
          <p className="mt-1 text-sm text-ink-soft">Làm đúng thứ tự đề gốc, chia phần 20 câu, câu sai lặp lại tới khi đúng. Hoặc thi thử một đề với đồng hồ.</p>
        </div>
        {MIDTERM_SETS.length > 0 && (
          <LinkButton href="#/midterm" variant="ghost" icon={<ClipboardCheck size={18} />}>
            Đề giữa kỳ
          </LinkButton>
        )}
      </header>
      <ul className="stagger grid gap-4 md:grid-cols-2">
        {EXAMS.map((e) => {
          let ok = 0
          let bad = 0
          for (const id of e.questionIds) {
            const s = stats[id]
            if (!s) continue
            if (s.lastCorrect) ok++
            else bad++
          }
          const src = { mode: 'exam' as const, id: e.id }
          const np = nextPart(sessions, src, e.questionIds.length)
          const total = e.questionIds.length
          return (
            <li key={e.id}>
              <Card className="hover-lift flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold" style={{ viewTransitionName: vtName('exam', e.id) }}>{e.code}</h2>
                    <p className="text-xs text-ink-faint">{e.title}</p>
                  </div>
                  {ok === total && total > 0 ? <Pill tone="good">Đã thuộc</Pill> : <Pill>{total} câu</Pill>}
                </div>
                <ProgressBar
                  value={ok + bad}
                  max={total}
                  label={`${e.code}: ${ok} đúng, ${bad} sai`}
                  segments={[
                    { value: ok, tone: 'good' },
                    { value: bad, tone: 'bad' },
                  ]}
                />
                <p className="text-xs text-ink-soft">
                  <span className="font-semibold text-good">{ok} đúng</span> · <span className="font-semibold text-bad">{bad} sai</span> · {total - ok - bad} chưa làm
                </p>
                <PartLinks ids={e.questionIds} done={completedParts(sessions, src)} params={{ mode: 'exam', exam: e.id }} />
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <LinkButton size="sm" href={href('/quiz', { mode: 'exam', exam: e.id, part: total > 20 ? (np ?? 1) : undefined })} icon={<Play size={16} />}>
                    {np && total > 20 ? `Phần ${np}` : 'Ôn đề'}
                  </LinkButton>
                  <LinkButton size="sm" variant="ghost" href={href('/quiz', { mode: 'exam', exam: e.id })}>
                    Cả đề
                  </LinkButton>
                  <LinkButton size="sm" variant="sign" href={href('/setup', { mode: 'mock', exam: e.id })} icon={<Timer size={16} />}>
                    Thi thử
                  </LinkButton>
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
