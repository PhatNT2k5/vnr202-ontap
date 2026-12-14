import { Play } from 'lucide-react'
import { LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Pill } from '../../design/components/Pill'
import { RingBadge } from '../../design/components/RingBadge'
import { CHAPTERS } from '../../data/chapters'
import { questionsOfChapter } from '../../data/catalog'
import { href, vtName } from '../../lib/router'
import { averageMastery, CHAPTER_DONE, coverage } from '../progress/mastery'
import { useProgress } from '../progress/store'
import { completedParts, nextPart } from '../quiz/partProgress'
import { PartLinks } from '../shared/PartLinks'

export function ChaptersPage() {
  const stats = useProgress((s) => s.stats)
  const sessions = useProgress((s) => s.sessions)
  return (
    <div>
      <header className="mb-5">
        <p className="eyebrow mb-1">5 chặng theo giáo trình 2021</p>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ôn theo chặng lịch sử</h1>
        <p className="mt-1 text-sm text-ink-soft">Đạt {CHAPTER_DONE} điểm ở một chương để mở khóa công trình của chương đó trên hòn đảo.</p>
      </header>
      <ul className="stagger flex flex-col gap-4">
        {CHAPTERS.map((c) => {
          const ids = questionsOfChapter(c.id)
          const score = averageMastery(ids, stats)
          const cov = coverage(ids, stats)
          const src = { mode: 'chapter' as const, id: c.id }
          const np = nextPart(sessions, src, ids.length)
          return (
            <li key={c.id}>
              <Card className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <RingBadge value={score} size={72} label={`Điểm chương ${Math.round(score)}`}>
                  <span className="text-center leading-tight">
                    <span className="block text-lg font-extrabold">{Math.round(score)}</span>
                  </span>
                </RingBadge>
                <div className="flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Pill tone="grass">Chặng {c.id + 1}</Pill>
                    <span className="text-xs text-ink-faint">Giáo trình chương {c.roman}</span>
                    <span className="text-xs text-ink-faint">{c.period}</span>
                    {score >= CHAPTER_DONE && <Pill tone="good">Hoàn thành</Pill>}
                  </div>
                  <h2 className="text-lg font-bold" style={{ viewTransitionName: vtName('chapter', c.id) }}>{c.title}</h2>
                  <p className="mb-2 text-xs text-ink-soft">
                    {ids.length} câu · đã làm {cov.seen}
                  </p>
                  <p className="mb-3 text-sm text-ink-soft">{c.topics.join(' · ')}</p>
                  <PartLinks ids={ids} done={completedParts(sessions, src)} params={{ mode: 'chapter', chapter: c.id }} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <LinkButton
                      size="sm"
                      href={href('/quiz', { mode: 'chapter', chapter: c.id, part: ids.length > 20 ? (np ?? 1) : undefined })}
                      icon={<Play size={16} />}
                      aria-disabled={ids.length === 0}
                    >
                      {ids.length > 20 ? (np ? `Học phần ${np}` : 'Ôn lại phần 1') : 'Ôn chương'}
                    </LinkButton>
                    {ids.length > 20 && (
                      <LinkButton size="sm" variant="ghost" href={href('/quiz', { mode: 'chapter', chapter: c.id })}>
                        Cả chương
                      </LinkButton>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
