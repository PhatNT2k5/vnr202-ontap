import { Play, Shuffle } from 'lucide-react'
import { LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { EmptyState } from '../../design/components/EmptyState'
import { ProgressBar } from '../../design/components/ProgressBar'
import { EXTRA_SETS } from '../../data/catalog'
import { href, vtName } from '../../lib/router'
import { useProgress } from '../progress/store'
import { completedParts, nextPart } from '../quiz/partProgress'
import { PartLinks } from '../shared/PartLinks'

export function ExtraPage() {
  const stats = useProgress((s) => s.stats)
  const sessions = useProgress((s) => s.sessions)
  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Không tính vào điểm thành thạo</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Bộ bổ sung</h1>
          <p className="mt-1 text-sm text-ink-soft">Các bộ câu ôn tập ngoài đề FE. Câu sai ở đây vẫn vào danh sách “Ôn câu sai”.</p>
        </div>
        {EXTRA_SETS.length > 1 && (
          <LinkButton href={href('/quiz', { mode: 'extra', exam: 'all' })} variant="ghost" icon={<Shuffle size={18} />}>
            Trộn tất cả
          </LinkButton>
        )}
      </header>
      {EXTRA_SETS.length === 0 ? (
        <EmptyState title="Chưa có bộ bổ sung" />
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2">
          {EXTRA_SETS.map((s) => {
            const ok = s.questionIds.filter((id) => stats[id]?.lastCorrect).length
            const src = { mode: 'extra' as const, id: s.id }
            const np = nextPart(sessions, src, s.questionIds.length)
            return (
              <li key={s.id}>
                <Card className="hover-lift flex h-full flex-col gap-3">
                  <div>
                    <h2 className="text-lg font-bold" style={{ viewTransitionName: vtName('extra', s.id) }}>{s.title}</h2>
                    <p className="text-xs text-ink-faint">{s.subtitle}</p>
                  </div>
                  <ProgressBar value={ok} max={s.questionIds.length} label={`${s.title}: ${ok}/${s.questionIds.length}`} tone="sign" />
                  <p className="text-xs text-ink-soft">
                    {ok}/{s.questionIds.length} câu đúng ở lần gần nhất
                  </p>
                  <PartLinks ids={s.questionIds} done={completedParts(sessions, src)} params={{ mode: 'extra', exam: s.id }} />
                  <div className="mt-auto flex gap-2">
                    <LinkButton size="sm" href={href('/quiz', { mode: 'extra', exam: s.id, part: s.questionIds.length > 20 ? (np ?? 1) : undefined })} icon={<Play size={16} />}>
                      {np && s.questionIds.length > 20 ? `Phần ${np}` : 'Làm bộ này'}
                    </LinkButton>
                    <LinkButton size="sm" variant="ghost" href={href('/quiz', { mode: 'extra', exam: s.id })}>
                      Cả bộ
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
