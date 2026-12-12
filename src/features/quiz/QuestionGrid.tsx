import { Flag } from 'lucide-react'
import type { Letter, Question } from '../../data/types'
import { cn } from '../../lib/cn'
import { isCorrect } from './grading'

interface Props {
  questions: Question[]
  answers: Record<string, Letter[]>
  flagged: string[]
  index: number
  reveal: boolean
  onJump: (i: number) => void
}

export function QuestionGrid({ questions, answers, flagged, index, reveal, onJump }: Props) {
  return (
    <nav aria-label="Danh sách câu hỏi">
      <ol className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 lg:grid-cols-6">
        {questions.map((q, i) => {
          const a = answers[q.id]
          const done = !!a && a.length > 0
          const ok = done && isCorrect(q, a)
          const flag = flagged.includes(q.id)
          const status = !done ? 'chưa làm' : !reveal ? 'đã làm' : ok ? 'đúng' : 'sai'
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => onJump(i)}
                aria-label={`Câu ${i + 1}: ${status}${flag ? ', đã gắn cờ' : ''}`}
                aria-current={i === index ? 'step' : undefined}
                className={cn(
                  'relative grid h-9 w-full place-items-center rounded-lg text-xs font-bold transition',
                  !done && 'bg-surface-3 text-ink-soft hover:bg-line',
                  done && !reveal && 'bg-info-bg text-info',
                  done && reveal && ok && 'bg-good-bg text-good',
                  done && reveal && !ok && 'bg-bad-bg text-bad',
                  i === index && 'ring-2 ring-accent ring-offset-2 ring-offset-surface',
                )}
              >
                {i + 1}
                {flag && <Flag size={10} className="absolute -right-0.5 -top-0.5 fill-sign text-sign-deep" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
