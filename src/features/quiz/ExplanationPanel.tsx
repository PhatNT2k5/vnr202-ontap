import { BookOpen, ChevronDown, Lightbulb, MessageSquareWarning } from 'lucide-react'
import { useEffect, useState } from 'react'
import { TIMELINE } from '../../data/catalog'
import { loadExplanations, type Explanations } from '../../data/explanations'
import { timelineExplanation } from '../../data/timelineQuiz'
import type { Letter, Question } from '../../data/types'
import { isCorrect } from './grading'

export function useExplanations(): Explanations | null {
  const [data, setData] = useState<Explanations | null>(null)
  useEffect(() => {
    let alive = true
    loadExplanations()
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({ why: {}, optionNotes: {}, tips: {} }))
    return () => {
      alive = false
    }
  }, [])
  return data
}

interface Props {
  question: Question
  picked: Letter[]
  data: Explanations | null
  open: boolean
  onToggle: () => void
}

export function ExplanationPanel({ question, picked, data, open, onToggle }: Props) {
  const correct = isCorrect(question, picked)
  const why = data?.why[question.id] ?? timelineExplanation(question.id, TIMELINE)
  const notes = data?.optionNotes[question.id] ?? {}
  const tip = data?.tips[question.id]
  const wrongPicks = picked.filter((l) => !question.answer.includes(l))
  const answerText = question.answer.map((l) => `${l}. ${question.options[l] ?? ''}`).join(' · ')

  return (
    <div className="slide-children mt-5 flex flex-col gap-3">
      {!correct && picked.length > 0 && (
        <section aria-label="Vì sao sai" className="rounded-xl border border-bad-line bg-bad-bg p-4 text-[0.875em] leading-relaxed">
          <h3 className="mb-2 flex items-center gap-2 font-bold text-bad">
            <MessageSquareWarning size={16} aria-hidden /> Vì sao sai?
          </h3>
          {wrongPicks.map((l) => (
            <p key={l} className="mb-2 text-ink">
              <strong>Bạn chọn {l}:</strong> {notes[l] ?? `"${question.options[l]}" không phải đáp án của câu này.`}
            </p>
          ))}
          <p className="text-ink">
            {/* The open panel below already repeats the "why" text, so skip it here. */}
            <strong className="text-good">Đáp án đúng: {answerText}.</strong> {open ? '' : (why ?? '')}
          </p>
        </section>
      )}

      {question.uncertain && question.note && (
        <p className="rounded-xl border border-warn-line bg-warn-bg p-3 text-[0.875em] text-warn">
          <strong>Lưu ý:</strong> {question.note}
        </p>
      )}

      <section className="rounded-xl border border-line bg-surface-2">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[0.875em] font-bold text-ink">
          <BookOpen size={16} aria-hidden className="text-accent-ink" />
          Giải thích
          <span className="ml-1 text-[0.75em] font-normal text-ink-faint">(phím G)</span>
          <ChevronDown size={16} aria-hidden className={`ml-auto transition ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div className="anim-slide-down border-t border-line px-4 py-3 text-[0.875em] leading-relaxed text-ink">
            {data === null ? (
              <p className="text-ink-faint">Đang tải giải thích…</p>
            ) : (
              <>
                <p className="mb-2">
                  <strong className="text-good">Đáp án: {answerText}.</strong> {why ?? 'Chưa có giải thích chi tiết cho câu này.'}
                </p>
                {Object.keys(notes).length > 0 && (
                  <ul className="mb-2 flex flex-col gap-1.5">
                    {(Object.entries(notes) as [Letter, string][])
                      .filter(([l]) => !question.answer.includes(l))
                      .map(([l, note]) => (
                        <li key={l} className="text-ink-soft">
                          <strong className="text-ink">{l} sai:</strong> {note}
                        </li>
                      ))}
                  </ul>
                )}
                {tip && (
                  <p className="flex gap-2 rounded-lg bg-warn-bg p-2 text-warn">
                    <Lightbulb size={16} className="mt-0.5 flex-none" aria-hidden /> {tip}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
