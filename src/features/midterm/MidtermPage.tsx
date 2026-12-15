import { Play, Shuffle } from 'lucide-react'
import { LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { EmptyState } from '../../design/components/EmptyState'
import { Pill } from '../../design/components/Pill'
import { ProgressBar } from '../../design/components/ProgressBar'
import { MIDTERM_QUESTIONS, MIDTERM_SETS } from '../../data/catalog'
import { href, vtName } from '../../lib/router'
import { useProgress } from '../progress/store'
import { completedParts, nextPart } from '../quiz/partProgress'
import { PartLinks } from '../shared/PartLinks'

const UNCERTAIN = MIDTERM_QUESTIONS.filter((q) => q.uncertain).length

export function MidtermPage() {
  const stats = useProgress((s) => s.stats)
  const sessions = useProgress((s) => s.sessions)

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Progress test, đề SEB, quiz Coursera & đề AI tạo · không tính vào điểm thành thạo</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Đề giữa kỳ</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Đáp án đối chiếu giáo trình 2021, mỗi câu có giải thích và nguồn (số trang giáo trình nếu có). Câu trùng giữa các đề được gộp, làm đúng ở đề này thì đề kia cũng tính.
            {UNCERTAIN > 0 && ` ${UNCERTAIN} câu không có phương án khớp hẳn giáo trình được gắn nhãn “chưa chắc”.`}
          </p>
        </div>
        {MIDTERM_SETS.length > 1 && (
          <LinkButton href={href('/quiz', { mode: 'midterm', exam: 'all' })} variant="ghost" icon={<Shuffle size={18} />}>
            Trộn tất cả
          </LinkButton>
        )}
      </header>
      {MIDTERM_SETS.length === 0 ? (
        <EmptyState title="Chưa có đề giữa kỳ" />
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2">
          {MIDTERM_SETS.map((s) => {
            let ok = 0
            let bad = 0
            for (const id of s.questionIds) {
              const st = stats[id]
              if (!st) continue
              if (st.lastCorrect) ok++
              else bad++
            }
            const total = s.questionIds.length
            const src = { mode: 'midterm' as const, id: s.id }
            const np = nextPart(sessions, src, total)
            return (
              <li key={s.id}>
                <Card className="hover-lift flex h-full flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold" style={{ viewTransitionName: vtName('midterm', s.id) }}>{s.title}</h2>
                      <p className="text-xs text-ink-faint">{s.subtitle}</p>
                    </div>
                    {ok === total && total > 0 ? <Pill tone="good">Đã thuộc</Pill> : <Pill>{total} câu</Pill>}
                  </div>
                  <ProgressBar
                    value={ok + bad}
                    max={total}
                    label={`${s.title}: ${ok} đúng, ${bad} sai`}
                    segments={[
                      { value: ok, tone: 'good' },
                      { value: bad, tone: 'bad' },
                    ]}
                  />
                  <p className="text-xs text-ink-soft">
                    <span className="font-semibold text-good">{ok} đúng</span> · <span className="font-semibold text-bad">{bad} sai</span> · {total - ok - bad} chưa làm
                  </p>
                  <PartLinks ids={s.questionIds} done={completedParts(sessions, src)} params={{ mode: 'midterm', exam: s.id }} />
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <LinkButton size="sm" href={href('/quiz', { mode: 'midterm', exam: s.id, part: total > 20 ? (np ?? 1) : undefined })} icon={<Play size={16} />}>
                      {np && total > 20 ? `Phần ${np}` : 'Làm đề'}
                    </LinkButton>
                    <LinkButton size="sm" variant="ghost" href={href('/quiz', { mode: 'midterm', exam: s.id })}>
                      Cả đề
                    </LinkButton>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
