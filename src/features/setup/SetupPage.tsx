import { Play, Shuffle, Timer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Breadcrumb } from '../../design/components/Breadcrumb'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { CHAPTERS, chapterLabel } from '../../data/chapters'
import { EXAMS, filterMain } from '../../data/catalog'
import { cn } from '../../lib/cn'
import { navigate } from '../../lib/router'
import { MOCK_DEFAULT_COUNT, MOCK_DEFAULT_MINUTES, RANDOM_COUNTS } from '../quiz/session'

export function SetupPage({ params }: { params: URLSearchParams }) {
  const mode = params.get('mode') === 'mock' ? 'mock' : 'random'
  return mode === 'mock' ? <MockSetup initialExam={params.get('exam') ?? ''} /> : <RandomSetup />
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('rounded-xl border-2 px-3 py-2 text-sm font-semibold transition', on ? 'border-accent bg-good-bg text-accent-ink' : 'border-line bg-surface text-ink-soft hover:border-grass')}
    >
      {children}
    </button>
  )
}

function RandomSetup() {
  const [count, setCount] = useState<number>(20)
  const [custom, setCustom] = useState('')
  const [chapters, setChapters] = useState<number[]>([])
  const [skip, setSkip] = useState(false)
  const pool = useMemo(() => filterMain({ chapters, skipUncertain: skip }).length, [chapters, skip])
  const n = custom ? Math.max(1, Number.parseInt(custom, 10) || 0) : count
  const effective = Math.min(n, pool)

  return (
    <div>
      <Breadcrumb items={[{ label: 'Tổng quan', href: '#/' }, { label: 'Trộn ngẫu nhiên' }]} />
      <h1 className="mb-5 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <Shuffle aria-hidden className="text-accent-ink" /> Trộn ngẫu nhiên
      </h1>
      <Card className="flex max-w-2xl flex-col gap-6">
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Số câu</legend>
          <div className="flex flex-wrap gap-2">
            {RANDOM_COUNTS.map((c) => (
              <Chip
                key={c}
                on={!custom && count === c}
                onClick={() => {
                  setCount(c)
                  setCustom('')
                }}
              >
                {c}
              </Chip>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">Tự nhập số câu</span>
              <input
                type="number"
                min={1}
                max={pool}
                placeholder="Tự nhập"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                className="h-11 w-28 rounded-xl border-2 border-line bg-surface px-3 text-ink"
              />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Chặng lịch sử (bỏ trống = tất cả)</legend>
          <div className="flex flex-wrap gap-2">
            {CHAPTERS.map((c) => (
              <Chip key={c.id} on={chapters.includes(c.id)} onClick={() => setChapters((cs) => (cs.includes(c.id) ? cs.filter((x) => x !== c.id) : [...cs, c.id]))}>
                {chapterLabel(c.id)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="h-4 w-4 accent-[var(--accent-to)]" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
          Bỏ các câu đáp án chưa chắc chắn
        </label>
        <p className="text-sm text-ink-soft" aria-live="polite">
          Có <strong className="text-ink">{pool}</strong> câu phù hợp{n > pool ? ` — sẽ lấy tất cả ${pool} câu` : ''}.
        </p>
        <div>
          <Button size="lg" disabled={effective === 0} icon={<Play size={20} />} onClick={() => navigate('/quiz', { mode: 'random', n: effective, ch: chapters.join(','), skip })}>
            Bắt đầu {effective} câu
          </Button>
        </div>
      </Card>
    </div>
  )
}

function MockSetup({ initialExam }: { initialExam: string }) {
  const [source, setSource] = useState<string>(initialExam)
  const [count, setCount] = useState(MOCK_DEFAULT_COUNT)
  const [minutes, setMinutes] = useState(MOCK_DEFAULT_MINUTES)
  const poolSize = filterMain({}).length
  const exam = EXAMS.find((e) => e.id === source)

  return (
    <div>
      <Breadcrumb items={[{ label: 'Tổng quan', href: '#/' }, { label: 'Thi thử' }]} />
      <h1 className="mb-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <Timer aria-hidden className="text-sign-deep" /> Thi thử
      </h1>
      <p className="mb-5 text-sm text-ink-soft">Giống thi thật: {MOCK_DEFAULT_COUNT} câu / {MOCK_DEFAULT_MINUTES} phút, chỉ biết đúng sai sau khi nộp. Hết giờ tự nộp.</p>
      <Card className="flex max-w-2xl flex-col gap-6">
        <label className="flex flex-col gap-2 text-sm font-bold">
          Nguồn câu hỏi
          <select value={source} onChange={(e) => setSource(e.target.value)} className="h-11 rounded-xl border-2 border-line bg-surface px-3 font-normal text-ink">
            <option value="">Toàn bộ ngân hàng ({poolSize} câu, lấy ngẫu nhiên)</option>
            {EXAMS.map((e) => (
              <option key={e.id} value={e.id}>
                Đề {e.code} (đảo thứ tự)
              </option>
            ))}
          </select>
        </label>
        {!exam && (
          <label className="flex flex-col gap-2 text-sm font-bold">
            Số câu: {Math.min(count, poolSize)}
            <input type="range" min={Math.min(10, poolSize)} max={Math.max(10, Math.min(100, poolSize))} step={5} value={count} onChange={(e) => setCount(Number(e.target.value))} className="accent-[var(--accent-to)]" />
          </label>
        )}
        <label className="flex flex-col gap-2 text-sm font-bold">
          Thời gian: {minutes} phút
          <input type="range" min={5} max={90} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="accent-[var(--accent-to)]" />
        </label>
        <div>
          <Button
            variant="sign"
            size="lg"
            disabled={!exam && poolSize === 0}
            icon={<Play size={20} />}
            onClick={() => navigate('/quiz', { mode: 'mock', exam: exam?.id, n: exam ? undefined : Math.min(count, poolSize), min: minutes })}
          >
            Bắt đầu thi · {exam ? exam.questionIds.length : Math.min(count, poolSize)} câu · {minutes} phút
          </Button>
        </div>
      </Card>
    </div>
  )
}
