import { Eye, EyeOff, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { LinkButton } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { CHAPTERS } from '../../data/chapters'
import { TIMELINE, TIMELINE_QUESTIONS } from '../../data/catalog'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { useProgress } from '../progress/store'

type Hide = 'none' | 'date' | 'event'

export function TimelinePage() {
  const [hide, setHide] = useState<Hide>('none')
  const [shown, setShown] = useState<Set<string>>(new Set())
  const stats = useProgress((s) => s.stats)
  const tlDone = TIMELINE_QUESTIONS.filter((q) => stats[q.id]?.lastCorrect).length

  const toggle = (id: string) =>
    setShown((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const setMode = (m: Hide) => {
    setHide(m)
    setShown(new Set())
  }

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">{TIMELINE.length} mốc · 1911 – 2021</p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Mốc thời gian</h1>
          <p className="mt-1 text-sm text-ink-soft">Che năm hoặc che sự kiện để tự kiểm tra, bấm vào một mốc để lật xem.</p>
        </div>
        <LinkButton href={href('/quiz', { mode: 'timeline', n: 20 })} icon={<ListChecks size={18} />}>
          Trắc nghiệm theo mốc ({tlDone}/{TIMELINE_QUESTIONS.length})
        </LinkButton>
      </header>

      <div role="radiogroup" aria-label="Chế độ xem" className="mb-5 inline-flex rounded-xl border border-line bg-surface p-1 text-sm font-semibold">
        {(
          [
            ['none', 'Hiện tất cả', Eye],
            ['date', 'Ẩn thời gian', EyeOff],
            ['event', 'Ẩn sự kiện', EyeOff],
          ] as const
        ).map(([m, label, Icon]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={hide === m}
            onClick={() => setMode(m)}
            className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5', hide === m ? 'bg-accent text-on-accent' : 'text-ink-soft hover:text-ink')}
          >
            <Icon size={14} aria-hidden /> {label}
          </button>
        ))}
      </div>

      {CHAPTERS.filter((c) => TIMELINE.some((e) => e.chapter === c.id)).map((c) => (
        <section key={c.id} className="mb-8">
          <h2 className="mb-3 flex items-baseline gap-2 text-lg font-bold">
            <span className="rounded-md bg-sign px-2 py-0.5 text-sm text-[#2b2000]">Chương {c.roman}</span>
            {c.title}
            <span className="text-sm font-normal text-ink-faint">{c.period}</span>
          </h2>
          <ol className="stagger relative ml-3 border-l-4 border-dashed border-line-strong pl-6">
            {TIMELINE.filter((e) => e.chapter === c.id).map((e) => {
              const reveal = hide === 'none' || shown.has(e.id)
              return (
                <li key={e.id} className="relative mb-3">
                  <span aria-hidden className="absolute -left-[37px] top-4 h-4 w-4 rotate-45 rounded-[3px] border-2 border-surface bg-grass-deep" />
                  <Card padded={false} className="overflow-hidden">
                    <button type="button" onClick={() => hide !== 'none' && toggle(e.id)} aria-expanded={hide === 'none' ? undefined : reveal} className="flex w-full flex-col gap-1 p-4 text-left sm:flex-row sm:gap-4">
                      <span className={cn('w-36 flex-none font-mono text-sm font-bold text-accent-ink', hide === 'date' && !reveal && 'rounded bg-surface-3 text-transparent select-none')}>
                        {e.date}
                      </span>
                      <span className="flex-1">
                        <span className={cn('block font-semibold', hide === 'event' && !reveal && 'rounded bg-surface-3 text-transparent select-none')}>{e.title}</span>
                        {reveal && <span className="mt-1 block text-sm text-ink-soft">{e.detail}</span>}
                        {!reveal && <span className="mt-1 block text-xs text-ink-faint">Bấm để xem</span>}
                      </span>
                    </button>
                  </Card>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
