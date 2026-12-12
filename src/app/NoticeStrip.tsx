import { ArrowRight, Download, Sparkles } from 'lucide-react'
import { CHAPTERS, chapterLabel } from '../data/chapters'
import { questionsOfChapter } from '../data/catalog'
import { href } from '../lib/router'
import { averageMastery, CHAPTER_DONE, pointsToDone } from '../features/progress/mastery'
import { useProgress } from '../features/progress/store'
import { usePwa } from '../features/pwa/pwa'
import type { ProgressState } from '../features/progress/types'

export interface Notice {
  id: string
  text: string
  cta?: { label: string; href?: string; action?: () => void }
  tone: 'info' | 'warn' | 'grass'
}

export function pickNotice(p: ProgressState, opts: { needRefresh: boolean; update: (() => void) | null }): Notice {
  if (opts.needRefresh) return { id: 'update', tone: 'info', text: 'Có phiên bản mới của app.', cta: { label: 'Cập nhật', action: opts.update ?? undefined } }
  const active = Object.values(p.active).filter((s) => !s.finished)
  const mock = active.find((s) => s.mode === 'mock')
  if (mock) return { id: 'mock', tone: 'warn', text: `Bài thi thử đang dở: ${mock.label}.`, cta: { label: 'Làm tiếp', href: href('/quiz', { mode: 'mock', resume: true }) } }
  const other = active.sort((a, b) => b.startedAt - a.startedAt)[0]
  if (other) {
    const done = Object.keys(other.answers).length
    return { id: 'active', tone: 'grass', text: `Bài đang dở: ${other.label} (${done}/${other.questionIds.length} câu).`, cta: { label: 'Làm tiếp', href: resumeHref(other) } }
  }
  if (p.wrong.length > 0) return { id: 'wrong', tone: 'warn', text: `Có ${p.wrong.length} câu sai đang chờ ôn lại.`, cta: { label: 'Ôn ngay', href: href('/quiz', { mode: 'wrong' }) } }
  const near = CHAPTERS.map((c) => ({ c, score: averageMastery(questionsOfChapter(c.id), p.stats) }))
    .filter((x) => x.score > 0 && x.score < CHAPTER_DONE)
    .sort((a, b) => b.score - a.score)[0]
  if (near) {
    return {
      id: 'near',
      tone: 'grass',
      text: `Còn ${pointsToDone(near.score)} điểm nữa ${chapterLabel(near.c.id)} hoàn thành — hòn đảo sẽ mọc thêm công trình mới.`,
      cta: { label: 'Ôn chặng này', href: href('/quiz', { mode: 'chapter', chapter: near.c.id }) },
    }
  }
  return { id: 'hello', tone: 'grass', text: 'Chào bạn! Mỗi chặng lịch sử hoàn thành sẽ mở khóa một công trình trên hòn đảo của bạn.', cta: { label: 'Bắt đầu với Đề thi', href: '#/exams' } }
}

export function resumeHref(s: ProgressState['active'][string]): string {
  return href('/quiz', {
    mode: s.mode,
    exam: s.examId,
    chapter: s.chapter,
    part: s.part,
    resume: true,
  })
}

const toneClass = {
  info: 'bg-info-bg text-info border-info/20',
  warn: 'bg-warn-bg text-warn border-warn-line',
  grass: 'bg-good-bg text-accent-ink border-good-line',
}

export function NoticeStrip() {
  const progress = useProgress((s) => s)
  const needRefresh = usePwa((s) => s.needRefresh)
  const update = usePwa((s) => s.update)
  const n = pickNotice(progress, { needRefresh, update: update ? () => void update() : null })
  return (
    <div role="status" className={`mb-5 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${toneClass[n.tone]}`}>
      {n.id === 'update' ? <Download size={16} aria-hidden /> : <Sparkles size={16} aria-hidden />}
      <span className="flex-1">{n.text}</span>
      {n.cta &&
        (n.cta.href ? (
          <a href={n.cta.href} className="inline-flex items-center gap-1 font-bold underline-offset-4 hover:underline">
            {n.cta.label} <ArrowRight size={14} aria-hidden />
          </a>
        ) : (
          <button type="button" onClick={n.cta.action} className="inline-flex items-center gap-1 font-bold underline-offset-4 hover:underline">
            {n.cta.label} <ArrowRight size={14} aria-hidden />
          </button>
        ))}
    </div>
  )
}
