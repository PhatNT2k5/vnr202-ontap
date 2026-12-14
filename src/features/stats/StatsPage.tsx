import { Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../../design/components/Button'
import { Card, SectionTitle } from '../../design/components/Card'
import { Dialog } from '../../design/components/Dialog'
import { CHAPTERS } from '../../data/chapters'
import { EXAMS, MAIN_IDS, questionsOfChapter } from '../../data/catalog'
import { formatDuration, formatScore, pct, score10 } from '../../lib/numbers'
import { studyStreak } from '../progress/achievements'
import { averageMastery, coverage } from '../progress/mastery'
import { progressStore, useProgress } from '../progress/store'
import { OfflineCard } from '../pwa/OfflineCard'
import { ActivityChart, lastDays } from './ActivityChart'
import { RadarChart } from './RadarChart'

const MODE_LABEL: Record<string, string> = {
  exam: 'Đề',
  chapter: 'Chặng',
  extra: 'Bổ sung',
  random: 'Ngẫu nhiên',
  mock: 'Thi thử',
  wrong: 'Câu sai',
  retry: 'Làm lại',
  timeline: 'Mốc',
  midterm: 'Giữa kỳ',
}

export default function StatsPage() {
  const stats = useProgress((s) => s.stats)
  const sessions = useProgress((s) => s.sessions)
  const wrong = useProgress((s) => s.wrong)
  const [confirm, setConfirm] = useState(false)

  const totals = useMemo(() => {
    let attempts = 0
    let correct = 0
    for (const s of Object.values(stats)) {
      attempts += s.attempts
      correct += s.correct
    }
    return { attempts, correct, cov: coverage(MAIN_IDS, stats), mastery: averageMastery(MAIN_IDS, stats) }
  }, [stats])

  const radar = CHAPTERS.map((c) => ({ label: c.roman, value: averageMastery(questionsOfChapter(c.id), stats) }))
  const days = lastDays(Object.values(stats).map((s) => s.lastAt).concat(sessions.map((s) => s.finishedAt)))
  const streak = studyStreak(sessions, stats)

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="eyebrow mb-1">Số liệu thật từ máy này</p>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Thống kê</h1>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Điểm thành thạo', `${Math.round(totals.mastery)}`],
          ['Câu đã phủ', `${totals.cov.seen}/${totals.cov.total}`],
          ['Độ chính xác', `${pct(totals.correct, totals.attempts)}%`],
          ['Chuỗi ngày học', `${streak} ngày`],
          ['Lượt trả lời', `${totals.attempts}`],
          ['Bài đã xong', `${sessions.length}`],
          ['Câu sai chờ ôn', `${wrong.length}`],
          ['Thi thử tốt nhất', (() => {
            const best = sessions.filter((s) => s.mode === 'mock').reduce((m, s) => Math.max(m, score10(s.correct, s.total)), 0)
            return best ? formatScore(best) : '—'
          })()],
        ].map(([k, v]) => (
          <Card key={k} padded={false} className="p-4">
            <p className="text-xs font-semibold text-ink-faint">{k}</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight">{v}</p>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle eyebrow="Theo chặng" title="Bản đồ năng lực" />
          <RadarChart data={radar} />
          <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-ink-soft sm:grid-cols-2">
            {CHAPTERS.map((c) => (
              <li key={c.id}>
                <strong className="text-ink">{c.roman}</strong> — {c.title}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <SectionTitle eyebrow="14 ngày" title="Hoạt động" />
          <ActivityChart days={days} />
        </Card>
      </div>

      <Card>
        <SectionTitle eyebrow="Theo đề" title="Tiến độ từng đề" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-faint">
                <th className="py-2 pr-3 font-semibold">Đề</th>
                <th className="py-2 pr-3 font-semibold">Đúng</th>
                <th className="py-2 pr-3 font-semibold">Sai</th>
                <th className="py-2 pr-3 font-semibold">Chưa làm</th>
                <th className="py-2 font-semibold">Điểm (lần gần nhất)</th>
              </tr>
            </thead>
            <tbody>
              {EXAMS.map((e) => {
                let ok = 0
                let bad = 0
                for (const id of e.questionIds) {
                  const s = stats[id]
                  if (s?.lastCorrect) ok++
                  else if (s) bad++
                }
                return (
                  <tr key={e.id} className="border-b border-line/60">
                    <td className="py-2 pr-3 font-semibold">{e.code}</td>
                    <td className="py-2 pr-3 text-good">{ok}</td>
                    <td className="py-2 pr-3 text-bad">{bad}</td>
                    <td className="py-2 pr-3 text-ink-soft">{e.questionIds.length - ok - bad}</td>
                    <td className="py-2 font-mono">{formatScore(score10(ok, e.questionIds.length))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionTitle eyebrow="Lịch sử" title="Bài đã làm" />
          {sessions.length === 0 ? (
            <p className="text-sm text-ink-soft">Chưa có bài nào.</p>
          ) : (
            <ul className="flex max-h-96 flex-col divide-y divide-line overflow-y-auto">
              {sessions.slice(0, 60).map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-20 flex-none rounded-md bg-surface-3 px-2 py-0.5 text-center text-xs font-semibold text-ink-soft">{MODE_LABEL[s.mode] ?? s.mode}</span>
                  <span className="flex-1">
                    <span className="block font-semibold">{s.label}</span>
                    <span className="block text-xs text-ink-faint">
                      {new Date(s.finishedAt).toLocaleString('vi-VN')} · {formatDuration(s.durationSec)}
                    </span>
                  </span>
                  <span className="font-mono font-bold">
                    {s.correct}/{s.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="flex flex-col gap-6">
          <OfflineCard />
          <Card>
            <SectionTitle eyebrow="Dữ liệu" title="Xoá tiến độ" />
            <p className="mb-3 text-sm text-ink-soft">Xoá toàn bộ tiến độ trên máy này. Nếu đang đồng bộ, máy khác vẫn giữ bản của chúng.</p>
            <Button variant="danger" size="sm" icon={<Trash2 size={16} />} onClick={() => setConfirm(true)}>
              Xoá dữ liệu
            </Button>
          </Card>
        </div>
      </div>

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Xoá toàn bộ tiến độ?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Huỷ
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                progressStore.getState().reset()
                setConfirm(false)
              }}
            >
              Xoá vĩnh viễn
            </Button>
          </>
        }
      >
        <p className="text-sm">Điểm, lịch sử, câu sai và bài đang dở sẽ bị xoá và không khôi phục được.</p>
      </Dialog>
    </div>
  )
}
