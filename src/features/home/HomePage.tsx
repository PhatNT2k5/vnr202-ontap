import { CirclePlay, Download, HelpCircle, ListRestart, Shuffle, Timer } from 'lucide-react'
import { useState } from 'react'
import { resumeHref } from '../../app/NoticeStrip'
import { LinkButton } from '../../design/components/Button'
import { Card, SectionTitle } from '../../design/components/Card'
import { IsoCube } from '../../design/components/Pill'
import { ProgressBar } from '../../design/components/ProgressBar'
import { EXAMS, MAIN_IDS } from '../../data/catalog'
import { chapterLabel } from '../../data/chapters'
import { href } from '../../lib/router'
import { CHAPTER_DONE, LEVEL_NAMES, MASTERY_GOAL } from '../progress/mastery'
import { InstallGuide } from '../pwa/InstallGuide'
import { useInstall } from '../pwa/useInstall'
import { ProgressIsland } from '../visual/ProgressIsland'
import { Achievements, Improve } from './InsightsPanel'
import { MasteryDialog } from './MasteryDialog'
import { useOverview } from './useOverview'

export function HomePage() {
  const o = useOverview()
  const [showFormula, setShowFormula] = useState(false)
  const [showInstall, setShowInstall] = useState(false)
  const install = useInstall()
  const active = Object.values(o.progress.active)
    .filter((s) => !s.finished)
    .sort((a, b) => b.startedAt - a.startedAt)

  return (
    <div className="flex flex-col gap-6">
      <section className="grid items-center gap-6 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <p className="eyebrow mb-2">Lịch sử Đảng Cộng sản Việt Nam</p>
          <h1 className="mb-3 text-4xl font-extrabold tracking-tight text-accent-ink sm:text-5xl">VNR202</h1>
          <p className="mb-5 max-w-md text-ink-soft">
            {MAIN_IDS.length} câu không trùng gộp từ {EXAMS.length} đề FE các kỳ. Mỗi chặng lịch sử bạn nắm vững sẽ dựng thêm một công trình trên hòn đảo.
          </p>
          <div className="mb-5 flex items-end gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Điểm thành thạo</p>
              <p className="text-5xl font-extrabold tracking-tight text-ink">
                {Math.round(o.mastery)}
                <span className="text-xl text-ink-faint">/100</span>
              </p>
            </div>
            <div className="mb-2 flex-1">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                <IsoCube /> {LEVEL_NAMES[o.level]} · cấp {o.level + 1}/5
              </p>
              <ProgressBar value={o.mastery} max={100} label="Điểm thành thạo" />
              <p className="mt-1 text-xs text-ink-faint">
                Đã phủ {o.coverage.seen}/{o.coverage.total} câu · mục tiêu {MASTERY_GOAL}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {active[0] ? (
              <LinkButton href={resumeHref(active[0])} size="lg" icon={<CirclePlay size={20} />}>
                Làm tiếp
              </LinkButton>
            ) : (
              <LinkButton href="#/exams" size="lg" icon={<CirclePlay size={20} />}>
                Bắt đầu ôn
              </LinkButton>
            )}
            <LinkButton href={href('/setup', { mode: 'mock' })} variant="sign" size="lg" icon={<Timer size={20} />}>
              Thi thử
            </LinkButton>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-info hover:underline" onClick={() => setShowFormula(true)}>
              <HelpCircle size={15} aria-hidden /> Cách tính điểm
            </button>
            {!install.installed && (
              <button
                type="button"
                className="inline-flex items-center gap-1 font-semibold text-info hover:underline"
                onClick={async () => {
                  if (!(await install.prompt())) setShowInstall(true)
                }}
              >
                <Download size={15} aria-hidden /> Cài app
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <ProgressIsland level={o.level} doneChapters={o.doneChapters} />
        </div>
      </section>

      {active.length > 0 && (
        <Card>
          <SectionTitle eyebrow="Bài đang dở" title="Làm tiếp" />
          <ul className="flex flex-col gap-2">
            {active.slice(0, 4).map((s) => {
              const done = Object.keys(s.answers).length
              return (
                <li key={s.key}>
                  <a href={resumeHref(s)} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 hover:bg-surface-2">
                    <CirclePlay size={18} className="text-accent-ink" aria-hidden />
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="block text-xs text-ink-faint">
                        {done}/{s.questionIds.length} câu{(s.round ?? 1) > 1 ? ` · vòng ${s.round}` : ''}
                        {s.mode === 'mock' ? ' · đồng hồ vẫn chạy' : ''}
                      </span>
                    </span>
                    <span className="w-24">
                      <ProgressBar size="sm" value={done} max={s.questionIds.length} label={s.label} />
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <section className="stagger grid gap-4 sm:grid-cols-3">
        <QuickAction href={href('/setup', { mode: 'random' })} icon={<Shuffle size={20} />} title="Trộn ngẫu nhiên" text="Chọn số câu, lọc theo chặng" />
        <QuickAction href={href('/quiz', { mode: 'wrong' })} icon={<ListRestart size={20} />} title={`Ôn câu sai (${o.progress.wrong.length})`} text="Câu sai cho tới khi làm đúng" />
        <QuickAction href="#/timeline" icon={<Timer size={20} />} title="Mốc thời gian" text="Dòng sự kiện 1911 – nay" />
      </section>

      <Card>
        <SectionTitle eyebrow="Tiến độ theo chặng" title="Các công trình trên đảo" action={<a href="#/chapters" className="text-sm font-semibold text-info hover:underline">Xem các chặng</a>} />
        <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {o.chapters.map((c) => (
            <li key={c.chapter.id} className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{chapterLabel(c.chapter.id)}</span>
                <span className={`font-mono text-sm font-bold ${c.done ? 'text-good' : 'text-ink-soft'}`}>{Math.round(c.score)}</span>
              </div>
              <ProgressBar size="sm" value={c.score} max={100} label={chapterLabel(c.chapter.id)} />
              <p className="mt-1 text-xs text-ink-faint">{c.done ? 'Đã hoàn thành' : `Cần ${CHAPTER_DONE} để mở công trình`}</p>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Achievements items={o.achievements} />
        <Improve weakChapters={o.weakChapters} weakQuestions={o.weakQuestions} />
      </div>

      <MasteryDialog open={showFormula} onClose={() => setShowFormula(false)} />
      <InstallGuide open={showInstall} onClose={() => setShowInstall(false)} />
    </div>
  )
}

function QuickAction({ href: to, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <a href={to} className="block-card hover-lift hover-wiggle flex items-center gap-3 p-4">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-good-bg text-accent-ink shadow-[0_3px_0_var(--good-line)]">{icon}</span>
      <span>
        <span className="block font-bold">{title}</span>
        <span className="block text-xs text-ink-soft">{text}</span>
      </span>
    </a>
  )
}
