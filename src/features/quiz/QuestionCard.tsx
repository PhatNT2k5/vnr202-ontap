import { AlertTriangle, Check, X } from 'lucide-react'
import type { Letter, Question } from '../../data/types'
import { LETTERS } from '../../data/types'
import { cn } from '../../lib/cn'
import { Pill } from '../../design/components/Pill'

interface Props {
  question: Question
  number: number
  total: number
  selected: Letter[]
  revealed: boolean
  onPick: (l: Letter) => void
  multi: boolean
}

export function QuestionCard({ question, number, total, selected, revealed, onPick, multi }: Props) {
  const letters = LETTERS.filter((l) => question.options[l] !== undefined)
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[0.82em]">
        <span className="font-mono font-semibold text-ink-soft">
          Câu {number}/{total}
        </span>
        {multi && <Pill tone="info">Chọn {question.answer.length} đáp án</Pill>}
        {question.uncertain && (
          <Pill tone="warn">
            <AlertTriangle size={12} aria-hidden /> Đáp án chưa chắc chắn
          </Pill>
        )}
      </div>
      <h2 className="mb-5 text-[1.3em] font-semibold leading-[1.45] text-ink" id="question-text">
        {question.question}
      </h2>
      <div role={multi ? 'group' : 'radiogroup'} aria-labelledby="question-text" className="stagger flex flex-col gap-3">
        {letters.map((l, i) => {
          const picked = selected.includes(l)
          const isAnswer = question.answer.includes(l)
          const state = revealed ? (isAnswer ? 'correct' : picked ? 'wrong' : 'idle') : picked ? 'picked' : 'idle'
          return (
            <button
              key={l}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={picked}
              aria-keyshortcuts={`${l} ${i + 1}`}
              disabled={revealed}
              onClick={() => onPick(l)}
              className={cn(
                'group flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-[1em] leading-relaxed transition',
                state === 'idle' && 'border-line bg-surface hover:-translate-y-0.5 hover:border-grass hover:bg-surface-2 hover:shadow-[0_6px_14px_-10px_rgba(30,60,20,0.45)]',
                state === 'picked' && 'border-accent bg-good-bg',
                state === 'correct' && 'anim-pop border-good-line bg-good-bg',
                state === 'wrong' && 'anim-shake border-bad-line bg-bad-bg',
                revealed && 'cursor-default',
              )}
            >
              <span
                className={cn(
                  'grid h-[2.2em] w-[2.2em] flex-none place-items-center rounded-lg text-[0.8em] font-bold shadow-[0_3px_0_rgba(0,0,0,0.12)]',
                  state === 'correct' ? 'bg-good text-surface' : state === 'wrong' ? 'bg-bad text-surface' : state === 'picked' ? 'bg-accent text-on-accent' : 'bg-surface-3 text-ink-soft',
                )}
              >
                {state === 'correct' ? <Check size="1.25em" aria-hidden className="anim-badge" /> : state === 'wrong' ? <X size="1.25em" aria-hidden className="anim-badge" /> : l}
              </span>
              <span className="pt-[0.1em] text-ink">
                <span className="sr-only">{l}. </span>
                {question.options[l]}
                {revealed && isAnswer && <span className="sr-only"> (đáp án đúng)</span>}
                {revealed && picked && !isAnswer && <span className="sr-only"> (bạn chọn, sai)</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
