import { ArrowLeft, ArrowRight, CheckCheck, Flag, Image as ImageIcon, Repeat, Square, Timer, Type, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Breadcrumb } from '../../design/components/Breadcrumb'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Dialog } from '../../design/components/Dialog'
import { EmptyState } from '../../design/components/EmptyState'
import { Pill } from '../../design/components/Pill'
import { ProgressBar } from '../../design/components/ProgressBar'
import { QUESTION_BY_ID, questionsOf } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { LETTERS } from '../../data/types'
import { cn } from '../../lib/cn'
import { formatDuration } from '../../lib/numbers'
import { randomId } from '../../lib/random'
import { href, vtName } from '../../lib/router'
import { pickState, progressStore } from '../progress/store'
import type { SavedSession, SessionRecord } from '../progress/types'
import { setQuizActive } from '../pwa/pwa'
import { play, streakTranspose } from '../sound/sound'
import { AUTONEXT_DELAYS, loadAutoNext, saveAutoNext, shouldAutoNext, type AutoNextDelay, type AutoNextSettings } from './autoNext'
import { COMBO_START, ComboBadge, ComboFloat, isMilestone, nextCombo, type ComboState } from './Combo'
import { ExplanationPanel, useExplanations } from './ExplanationPanel'
import { gradeAll, isCorrect, isMulti, toggleLetter, type Grade } from './grading'
import { QuestionCard } from './QuestionCard'
import { QuestionGrid } from './QuestionGrid'
import { ResultView } from './ResultView'
import { nextRound, pendingIds } from './rounds'
import { buildSession, parseQuizParams, resumable, sessionKey, type QuizRequest } from './session'
import { SourceImageDialog } from './SourceImageDialog'
import { loadTextSize, saveTextSize, stepTextSize, TEXT_SIZE_LABEL, TEXT_SIZE_REM, TEXT_SIZES, type TextSize } from './textSize'
import { isDanger, useCountdown } from './timer'

const ROUND_MODES = new Set(['exam', 'chapter', 'extra', 'midterm', 'timeline'])

function backHrefFor(req: QuizRequest): string {
  switch (req.mode) {
    case 'exam':
      return '#/exams'
    case 'chapter':
      return '#/chapters'
    case 'extra':
      return '#/extra'
    case 'midterm':
      return '#/midterm'
    case 'timeline':
      return '#/timeline'
    case 'mock':
      return req.exam ? '#/exams' : '#/'
    default:
      return '#/'
  }
}

/** Matches the set card's title so it morphs into this heading on navigation. */
function headingVt(req: QuizRequest): string | undefined {
  if (req.mode === 'exam' || req.mode === 'extra' || req.mode === 'midterm') return vtName(req.mode, req.exam)
  if (req.mode === 'chapter') return vtName('chapter', req.chapter)
  return undefined
}

function backLabel(req: QuizRequest): string {
  return { exam: 'Đề thi', chapter: 'Chương', extra: 'Bộ bổ sung', midterm: 'Giữa kỳ', timeline: 'Mốc thời gian' }[req.mode as string] ?? 'Tổng quan'
}

export function QuizPage({ params }: { params: URLSearchParams }) {
  const qs = params.toString()
  const req = useMemo(() => parseQuizParams(new URLSearchParams(qs)), [qs])
  const [restart, setRestart] = useState(0)
  if (!req) {
    return <EmptyState title="Đường dẫn bài làm không hợp lệ" action={<a className="voxel-btn voxel-primary h-10 px-4 text-sm" href="#/">Về tổng quan</a>} />
  }
  return <QuizRunner key={qs + ':' + restart} req={req} fresh={restart > 0} onRestart={() => setRestart((n) => n + 1)} />
}

interface Init {
  session: SavedSession | null
  error?: string
}

function initSession(req: QuizRequest, fresh: boolean): Init {
  const state = pickState(progressStore.getState())
  const key = sessionKey(req)
  const existing = state.active[key]
  if (!fresh && resumable(req.mode) && existing && !existing.finished && (req.resume || req.mode !== 'mock')) {
    const ids = existing.questionIds.filter((id) => QUESTION_BY_ID.has(id))
    if (ids.length > 0) return { session: { ...existing, questionIds: ids, index: Math.min(existing.index, ids.length - 1) } }
  }
  if (fresh) progressStore.getState().dropSession(key)
  const built = buildSession(req, state)
  return built.error ? { session: null, error: built.error } : { session: built.session ?? null }
}

function QuizRunner({ req, fresh, onRestart }: { req: QuizRequest; fresh: boolean; onRestart: () => void }) {
  const [init] = useState(() => initSession(req, fresh))
  const [session, setSession] = useState<SavedSession | null>(init.session)
  const [pending, setPending] = useState<Letter[]>([])
  const [explainOpen, setExplainOpen] = useState(false)
  const [imageOpen, setImageOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [roundDone, setRoundDone] = useState(false)
  const [result, setResult] = useState<{ grade: Grade; durationSec: number; questions: Question[]; answers: Record<string, Letter[]> } | null>(null)
  const [autoNext, setAutoNext] = useState<AutoNextSettings>(loadAutoNext)
  const autoTimer = useRef<number | undefined>(undefined)
  const [textSize, setTextSizeState] = useState<TextSize>(loadTextSize)
  const setTextSize = useCallback((s: TextSize) => {
    setTextSizeState(s)
    saveTextSize(s)
  }, [])
  const bumpTextSize = useCallback((dir: 1 | -1) => {
    setTextSizeState((cur) => {
      const next = stepTextSize(cur, dir)
      saveTextSize(next)
      return next
    })
  }, [])
  const [combo, setCombo] = useState<ComboState>(COMBO_START)
  const comboRef = useRef<ComboState>(COMBO_START)
  const explanations = useExplanations()

  const mock = req.mode === 'mock'
  const rounds = ROUND_MODES.has(req.mode)
  const canResume = resumable(req.mode)

  useEffect(() => {
    setQuizActive(!result)
    return () => setQuizActive(false)
  }, [result])
  useEffect(() => () => window.clearTimeout(autoTimer.current), [])

  const questions = useMemo(() => (session ? questionsOf(session.questionIds) : []), [session])
  const q = session ? questions[session.index] : undefined

  const commit = useCallback(
    (next: SavedSession) => {
      setSession(next)
      if (canResume) progressStore.getState().saveSession(next)
    },
    [canResume],
  )

  const finish = useCallback(
    (s: SavedSession) => {
      window.clearTimeout(autoTimer.current)
      const scopeIds = rounds ? (s.partIds ?? s.questionIds) : s.questionIds
      const scope = questionsOf(scopeIds)
      const graded = rounds ? { ...s.firstAnswers } : s.answers
      const grade = gradeAll(scope, graded)
      const now = Date.now()
      if (mock) for (const item of scope) if (s.answers[item.id]?.length) progressStore.getState().recordAnswer(item.id, isCorrect(item, s.answers[item.id]), now)
      const allCorrectNow = rounds && pendingIds(questionsOf(s.questionIds), s.answers).length === 0
      const record: SessionRecord = {
        id: randomId('s'),
        mode: s.mode,
        label: s.label,
        examId: s.examId,
        chapter: s.chapter,
        // A part only counts as completed when its rounds ended with everything correct.
        part: s.part && (!rounds || allCorrectNow) ? s.part : undefined,
        total: grade.total,
        correct: grade.correct,
        answered: grade.answered,
        durationSec: Math.round((now - s.startedAt) / 1000),
        finishedAt: now,
      }
      progressStore.getState().finishSession(record, [...grade.wrongIds, ...grade.blankIds], canResume ? s.key : undefined)
      setResult({ grade, durationSec: record.durationSec, questions: scope, answers: graded })
    },
    [canResume, mock, rounds],
  )

  const timeLeft = useCountdown(mock ? session?.deadline : undefined, () => {
    if (session && !result) finish(session)
  })

  const goTo = useCallback(
    (i: number) => {
      if (!session) return
      window.clearTimeout(autoTimer.current)
      const index = Math.max(0, Math.min(questions.length - 1, i))
      setPending([])
      setExplainOpen(false)
      commit({ ...session, index })
    },
    [commit, questions.length, session],
  )

  const endOfRound = useCallback(
    (s: SavedSession) => {
      if (rounds && pendingIds(questionsOf(s.questionIds), s.answers).length > 0) {
        play('ok')
        setRoundDone(true)
      } else finish(s)
    },
    [finish, rounds],
  )

  const next = useCallback(() => {
    if (!session) return
    if (session.index < questions.length - 1) goTo(session.index + 1)
    else if (mock) setConfirmOpen(true)
    else {
      const unanswered = questions.findIndex((x) => !session.answers[x.id]?.length)
      if (unanswered >= 0) goTo(unanswered)
      else endOfRound(session)
    }
  }, [endOfRound, goTo, mock, questions, session])

  const submit = useCallback(
    (letters: Letter[]) => {
      if (!session || !q || letters.length === 0) return
      const correct = isCorrect(q, letters)
      progressStore.getState().recordAnswer(q.id, correct)
      const firstAnswers: Record<string, Letter[]> = { ...session.firstAnswers }
      if ((session.round ?? 1) === 1 && !(q.id in firstAnswers)) firstAnswers[q.id] = letters
      const updated = { ...session, answers: { ...session.answers, [q.id]: letters }, firstAnswers }
      commit(updated)
      setPending([])
      setExplainOpen(false)
      const c = nextCombo(comboRef.current, correct)
      comboRef.current = c
      setCombo(c)
      if (!correct) play('wrong')
      else if (isMilestone(c.streak)) play('combo')
      else play('correct', streakTranspose(c.streak))
      const last = updated.index >= questions.length - 1
      if (shouldAutoNext(autoNext, { correct, mock, last })) {
        autoTimer.current = window.setTimeout(() => {
          setSession((cur) => {
            if (!cur || cur.index !== updated.index) return cur
            const moved = { ...cur, index: cur.index + 1 }
            if (canResume) progressStore.getState().saveSession(moved)
            return moved
          })
          setExplainOpen(false)
        }, autoNext.delay)
      }
    },
    [autoNext, canResume, commit, mock, q, questions.length, session],
  )

  const pick = useCallback(
    (l: Letter) => {
      if (!session || !q || q.options[l] === undefined) return
      if (mock) {
        const cur = session.answers[q.id] ?? []
        const letters = isMulti(q) ? toggleLetter(cur, l) : [l]
        commit({ ...session, answers: { ...session.answers, [q.id]: letters } })
        return
      }
      if (session.answers[q.id]?.length) return
      if (isMulti(q)) setPending((p) => toggleLetter(p, l))
      else submit([l])
    },
    [commit, mock, q, session, submit],
  )

  const toggleFlag = useCallback(() => {
    if (!session || !q) return
    const flagged = session.flagged ?? []
    commit({ ...session, flagged: flagged.includes(q.id) ? flagged.filter((x) => x !== q.id) : [...flagged, q.id] })
  }, [commit, q, session])

  const startNextRound = () => {
    if (!session) return
    const ids = nextRound(questionsOf(session.questionIds), session.answers)
    setRoundDone(false)
    comboRef.current = COMBO_START
    setCombo(COMBO_START)
    commit({ ...session, questionIds: ids, answers: {}, index: 0, round: (session.round ?? 1) + 1 })
  }

  const revealed = !!(q && !mock && session?.answers[q.id]?.length)

  useEffect(() => {
    if (result || roundDone) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.closest('dialog[open]'))) return
      const key = e.key.toUpperCase()
      const idx = LETTERS.indexOf(key as Letter)
      const num = ['1', '2', '3', '4'].indexOf(e.key)
      if (idx >= 0 || num >= 0) {
        e.preventDefault()
        pick(LETTERS[idx >= 0 ? idx : num])
      } else if (e.key === 'Enter') {
        if (t && t.tagName === 'BUTTON') return
        e.preventDefault()
        if (q && !mock && isMulti(q) && !revealed && pending.length) submit(pending)
        else if (revealed || mock) next()
      } else if (e.key === 'ArrowRight') goTo((session?.index ?? 0) + 1)
      else if (e.key === 'ArrowLeft') goTo((session?.index ?? 0) - 1)
      else if (key === 'I') setImageOpen(true)
      else if (key === 'G' && revealed) setExplainOpen((o) => !o)
      else if (key === 'F') toggleFlag()
      else if (e.key === '+' || e.key === '=') bumpTextSize(1)
      else if (e.key === '-') bumpTextSize(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, mock, next, pending, pick, q, result, revealed, roundDone, session?.index, bumpTextSize, submit, toggleFlag])

  const crumbs = [{ label: backLabel(req), href: backHrefFor(req) }, { label: session?.label ?? 'Làm bài' }]

  if (!session || init.error) {
    return (
      <>
        <Breadcrumb items={crumbs} />
        <EmptyState
          title={init.error ?? 'Không có câu hỏi'}
          action={<a className="voxel-btn voxel-primary h-10 px-4 text-sm" href={backHrefFor(req)}>Quay lại</a>}
        >
          {req.mode === 'wrong' ? 'Bạn chưa có câu sai nào. Tuyệt vời!' : undefined}
        </EmptyState>
      </>
    )
  }

  if (result) {
    const misses = result.grade.wrongIds.length + result.grade.blankIds.length
    return (
      <>
        <Breadcrumb items={crumbs} />
        <ResultView
          grade={result.grade}
          questions={result.questions}
          answers={result.answers}
          durationSec={result.durationSec}
          label={session.label}
          backHref={backHrefFor(req)}
          onRestart={onRestart}
          retryHref={misses > 0 ? href('/quiz', { mode: 'retry' }) : null}
        />
      </>
    )
  }

  if (roundDone) {
    const left = pendingIds(questions, session.answers).length
    return (
      <>
        <Breadcrumb items={crumbs} />
        <Card className="anim-rise mx-auto max-w-xl text-center">
          <Repeat className="anim-badge mx-auto mb-3 text-accent-ink" size={32} aria-hidden />
          <p className="eyebrow mb-1">Hết vòng {session.round ?? 1}</p>
          <h2 className="mb-2 text-xl font-bold">Còn {left} câu chưa đúng</h2>
          <p className="mb-5 text-sm text-ink-soft">Làm vòng mới chỉ gồm các câu này (đã đảo thứ tự). Điểm vẫn tính theo lần làm đầu tiên.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={startNextRound} icon={<Repeat size={18} />}>
              Làm vòng {(session.round ?? 1) + 1}
            </Button>
            <Button variant="ghost" onClick={() => finish(session)}>
              Kết thúc, xem kết quả
            </Button>
          </div>
        </Card>
      </>
    )
  }

  if (!q) return null
  const multi = isMulti(q)
  const selected = mock ? (session.answers[q.id] ?? []) : revealed ? session.answers[q.id] : pending
  const answeredCount = questions.filter((x) => session.answers[x.id]?.length).length
  const blanks = questions.length - answeredCount
  const flagged = session.flagged ?? []
  const isLast = session.index >= questions.length - 1

  return (
    <>
      <Breadcrumb items={crumbs} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl" style={{ viewTransitionName: headingVt(req) }}>
          {session.label}
        </h1>
        {(session.round ?? 1) > 1 && <Pill tone="info">Vòng {session.round}</Pill>}
        {!mock && (
          <span className="ml-auto">
            <ComboBadge combo={combo} />
          </span>
        )}
        {mock && session.deadline && (
          <span
            role="timer"
            aria-live="off"
            aria-label={`Còn lại ${formatDuration(timeLeft / 1000)}`}
            className={cn(
              'ml-auto inline-flex items-center gap-2 rounded-xl px-3 py-1.5 font-mono text-lg font-semibold',
              isDanger(timeLeft) ? 'animate-pulse bg-bad-bg text-bad' : 'bg-surface-3 text-ink',
            )}
          >
            <Timer size={18} aria-hidden /> {formatDuration(timeLeft / 1000)}
          </span>
        )}
      </div>
      <div className="mb-5">
        <ProgressBar value={answeredCount} max={questions.length} label={`Đã làm ${answeredCount}/${questions.length} câu`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <Card className="relative" style={{ fontSize: TEXT_SIZE_REM[textSize] }}>
          {!mock && <ComboFloat combo={combo} />}
          {/* keyed per question (and round) so the next question slides in */}
          <div key={`${session.round ?? 1}:${q.id}`} className="anim-q">
            <QuestionCard question={q} number={session.index + 1} total={questions.length} selected={selected} revealed={revealed} onPick={pick} multi={multi} />
          </div>

          {!mock && multi && !revealed && (
            <div className="mt-4">
              <Button onClick={() => submit(pending)} disabled={pending.length === 0} icon={<CheckCheck size={18} />}>
                Kiểm tra
              </Button>
            </div>
          )}

          {revealed && <ExplanationPanel question={q} picked={session.answers[q.id]} data={explanations} open={explainOpen} onToggle={() => setExplainOpen((o) => !o)} />}

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button variant="ghost" size="sm" onClick={() => goTo(session.index - 1)} disabled={session.index === 0} icon={<ArrowLeft size={16} />}>
              Câu trước
            </Button>
            <Button variant="ghost" size="sm" onClick={toggleFlag} aria-pressed={flagged.includes(q.id)} icon={<Flag size={16} className={flagged.includes(q.id) ? 'fill-sign text-sign-deep' : ''} />}>
              {flagged.includes(q.id) ? 'Bỏ cờ' : 'Gắn cờ'}
            </Button>
            {q.sources.some((s) => s.image) && (
              <Button variant="ghost" size="sm" onClick={() => setImageOpen(true)} icon={<ImageIcon size={16} />}>
                Ảnh gốc
              </Button>
            )}
            <span className="flex-1" />
            {(revealed || mock) && (
              <Button size="sm" onClick={next} icon={!isLast ? <ArrowRight size={16} /> : undefined}>
                {isLast ? (mock ? 'Nộp bài' : 'Hoàn thành') : 'Câu tiếp'}
              </Button>
            )}
          </div>
        </Card>

        <aside className="flex flex-col gap-4">
          <Card padded={false} className="p-4">
            <h2 className="mb-3 text-sm font-bold text-ink-soft">Danh sách câu</h2>
            <QuestionGrid questions={questions} answers={session.answers} flagged={flagged} index={session.index} reveal={!mock} onJump={goTo} />
            <div className="mt-4 flex flex-col gap-2">
              {mock ? (
                <Button variant="sign" size="sm" onClick={() => setConfirmOpen(true)} icon={<Square size={14} />}>
                  Nộp bài
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => finish(session)} icon={<Square size={14} />}>
                  Kết thúc sớm
                </Button>
              )}
            </div>
          </Card>
          <Card padded={false} className="p-4 text-sm">
            <p className="mb-2 flex items-center gap-2 font-semibold">
              <Type size={14} aria-hidden className="text-accent-ink" /> Cỡ chữ
            </p>
            <div role="radiogroup" aria-label="Cỡ chữ câu hỏi" className="grid grid-cols-3 gap-1 rounded-xl bg-surface-3 p-1">
              {TEXT_SIZES.map((s, i) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={textSize === s}
                  onClick={() => setTextSize(s)}
                  className={cn(
                    'rounded-lg py-1.5 font-semibold transition',
                    textSize === s ? 'bg-surface text-ink shadow-[0_2px_0_rgba(0,0,0,0.12)]' : 'text-ink-soft hover:text-ink',
                  )}
                >
                  <span aria-hidden style={{ fontSize: `${0.8 + i * 0.15}rem` }}>
                    A
                  </span>
                  <span className="sr-only">{TEXT_SIZE_LABEL[s]}</span>
                </button>
              ))}
            </div>
          </Card>
          {!mock && (
            <Card padded={false} className="p-4 text-sm">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--accent-to)]"
                  checked={autoNext.enabled}
                  onChange={(e) => {
                    const s = { ...autoNext, enabled: e.target.checked }
                    setAutoNext(s)
                    saveAutoNext(s)
                  }}
                />
                <Zap size={14} aria-hidden className="text-sign-deep" /> Tự chuyển khi đúng
              </label>
              <label className="mt-2 flex items-center gap-2 text-ink-soft">
                Sau
                <select
                  className="rounded-lg border border-line bg-surface px-2 py-1 text-ink"
                  value={autoNext.delay}
                  disabled={!autoNext.enabled}
                  onChange={(e) => {
                    const s = { ...autoNext, delay: Number(e.target.value) as AutoNextDelay }
                    setAutoNext(s)
                    saveAutoNext(s)
                  }}
                >
                  {AUTONEXT_DELAYS.map((d) => (
                    <option key={d} value={d}>
                      {d / 1000} giây
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-3 text-xs leading-relaxed text-ink-faint">Phím tắt: A–D hoặc 1–4 chọn · Enter kiểm tra/câu tiếp · ← → chuyển câu · I ảnh gốc · G giải thích · F gắn cờ · + − cỡ chữ</p>
            </Card>
          )}
        </aside>
      </div>

      <SourceImageDialog question={q} open={imageOpen} onClose={() => setImageOpen(false)} />
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Nộp bài?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Làm tiếp
            </Button>
            <Button
              variant="sign"
              onClick={() => {
                setConfirmOpen(false)
                finish(session)
              }}
            >
              Nộp bài
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink">
          {blanks > 0 ? (
            <>
              Bạn còn <strong className="text-bad">{blanks} câu bỏ trống</strong>. Câu bỏ trống tính là sai.
            </>
          ) : (
            'Bạn đã làm hết các câu. Nộp bài để xem kết quả.'
          )}
        </p>
      </Dialog>
    </>
  )
}
