import { Clock, Image as ImageIcon, ListRestart, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Confetti } from '../../design/components/Confetti'
import { Pill } from '../../design/components/Pill'
import { ScoreRing } from '../../design/components/ScoreRing'
import { ScoreScale } from '../../design/components/ScoreScale'
import type { Letter, Question } from '../../data/types'
import { useCountUp } from '../../lib/motion'
import { formatDuration, formatScore, pct, score10 } from '../../lib/numbers'
import { play, type Cue } from '../sound/sound'
import { ExplanationPanel, useExplanations } from './ExplanationPanel'
import { verdict, type Grade } from './grading'
import { SourceImageDialog } from './SourceImageDialog'

/** Every finished run gets a celebratory sound; strong scores get the full fanfare and confetti. */
function celebration(s10: number): { cue: Cue; confetti: number } {
  if (s10 >= 8) return { cue: 'fanfare', confetti: 160 }
  if (s10 >= 6.5) return { cue: 'fanfare', confetti: 70 }
  return { cue: 'complete', confetti: 0 }
}

interface Props {
  grade: Grade
  questions: Question[]
  answers: Record<string, Letter[]>
  durationSec: number
  label: string
  backHref: string
  onRestart: () => void
  retryHref: string | null
}

export function ResultView({ grade, questions, answers, durationSec, label, backHref, onRestart, retryHref }: Props) {
  const s10 = score10(grade.correct, grade.total)
  const v = verdict(s10)
  const party = celebration(s10)
  const rate = pct(grade.correct, grade.total)
  const shownScore = useCountUp(s10, 1200, 150)
  const shownRate = useCountUp(rate, 1200, 150)
  const shownCorrect = useCountUp(grade.correct, 1200, 150)
  const data = useExplanations()
  const [openId, setOpenId] = useState<string | null>(null)
  const [imageQ, setImageQ] = useState<Question | null>(null)
  const played = useRef(false)
  const review = questions.filter((q) => grade.wrongIds.includes(q.id) || grade.blankIds.includes(q.id))

  useEffect(() => {
    if (played.current) return
    played.current = true
    play(party.cue)
  }, [party.cue])

  return (
    <div className="stagger flex flex-col gap-6">
      {party.confetti > 0 && <Confetti count={party.confetti} />}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreScale score={shownScore} />
          <div className="flex-1">
            <p className="eyebrow mb-1">Kết quả · {label}</p>
            <p className="anim-score text-5xl font-extrabold tabular-nums tracking-tight text-ink" aria-label={`${formatScore(s10)} trên 10`}>
              {formatScore(Math.round(shownScore * 10) / 10)}
              <span className="ml-1 text-xl font-bold text-ink-faint">/10</span>
            </p>
            <p className="mt-2 text-ink-soft">{v.text}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-xl bg-good-bg p-3">
                <dt className="text-xs text-good">Đúng</dt>
                <dd className="text-lg font-bold text-good">
                  {Math.round(shownCorrect)}/{grade.total}
                </dd>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-surface-2 p-3">
                <ScoreRing value={shownRate} size={36} />
                <div>
                  <dt className="text-xs text-ink-soft">Tỉ lệ</dt>
                  <dd className="text-lg font-bold tabular-nums" aria-label={`${rate}%`}>
                    {Math.round(shownRate)}%
                  </dd>
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-ink-soft">Đã làm</dt>
                <dd className="text-lg font-bold">{grade.answered}</dd>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="flex items-center gap-1 text-xs text-ink-soft">
                  <Clock size={12} aria-hidden /> Thời gian
                </dt>
                <dd className="font-mono text-lg font-bold">{formatDuration(durationSec)}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {retryHref && (
            <LinkButton href={retryHref} icon={<ListRestart size={18} />}>
              Làm lại câu sai ({grade.wrongIds.length + grade.blankIds.length})
            </LinkButton>
          )}
          <Button variant="ghost" onClick={onRestart} icon={<RotateCcw size={18} />}>
            Làm lại
          </Button>
          <LinkButton variant="ghost" href={backHref} icon={<Undo2 size={18} />}>
            Về danh sách
          </LinkButton>
        </div>
      </Card>

      {review.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Câu sai và bỏ trống ({review.length})</h2>
          <ol className="flex flex-col gap-3">
            {review.map((q) => {
              const a = answers[q.id] ?? []
              const blank = a.length === 0
              return (
                <li key={q.id}>
                  <Card padded={false} className="p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Pill tone={blank ? 'neutral' : 'bad'}>{blank ? 'Bỏ trống' : `Bạn chọn ${a.join(', ')}`}</Pill>
                      <Pill tone="good">Đáp án {q.answer.join(', ')}</Pill>
                      {q.sources.some((s) => s.image) && (
                        <button type="button" onClick={() => setImageQ(q)} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-info hover:underline">
                          <ImageIcon size={14} aria-hidden /> Ảnh gốc
                        </button>
                      )}
                    </div>
                    <p className="font-medium leading-relaxed">{q.question}</p>
                    <ExplanationPanel question={q} picked={a} data={data} open={openId === q.id} onToggle={() => setOpenId(openId === q.id ? null : q.id)} />
                  </Card>
                </li>
              )
            })}
          </ol>
        </section>
      )}
      {imageQ && <SourceImageDialog question={imageQ} open onClose={() => setImageQ(null)} />}
    </div>
  )
}
