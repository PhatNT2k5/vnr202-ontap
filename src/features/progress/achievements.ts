import { dayKey } from '../../lib/numbers'
import type { ProgressState } from './types'

export interface Achievement {
  id: string
  title: string
  description: string
  current: number
  target: number
  unlocked: boolean
}

export interface AchievementInput {
  progress: ProgressState
  mainIds: readonly string[]
  exams: readonly { id: string; code: string; questionIds: string[] }[]
  now?: number
}

export function studyStreak(sessions: ProgressState['sessions'], stats: ProgressState['stats'], now = Date.now()): number {
  const days = new Set<string>()
  for (const s of sessions) days.add(dayKey(s.finishedAt))
  for (const st of Object.values(stats)) if (st.lastAt) days.add(dayKey(st.lastAt))
  // Count back from today (or yesterday, so an unbroken streak survives until midnight).
  let cursor = new Date(now)
  if (!days.has(dayKey(cursor.getTime()))) cursor = new Date(cursor.getTime() - 86_400_000)
  let streak = 0
  while (days.has(dayKey(cursor.getTime()))) {
    streak++
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1, 12)
  }
  return streak
}

export function computeAchievements({ progress, mainIds, exams, now = Date.now() }: AchievementInput): Achievement[] {
  const { stats, sessions, wrong } = progress
  const seen = mainIds.filter((id) => (stats[id]?.attempts ?? 0) > 0).length
  const half = Math.ceil(mainIds.length / 2)

  let bestExam = 0
  let bestExamTotal = exams[0]?.questionIds.length ?? 60
  for (const e of exams) {
    const ok = e.questionIds.filter((id) => stats[id]?.lastCorrect).length
    if (ok / Math.max(1, e.questionIds.length) > bestExam / Math.max(1, bestExamTotal)) {
      bestExam = ok
      bestExamTotal = e.questionIds.length
    }
  }

  const mockBest = sessions
    .filter((s) => s.mode === 'mock' && s.total >= 30)
    .reduce((m, s) => Math.max(m, (s.correct / s.total) * 10), 0)
  const everWrong = Object.values(stats).some((s) => s.attempts > s.correct)
  const streak = studyStreak(sessions, stats, now)

  return [
    { id: 'half', title: 'Phủ nửa ngân hàng', description: `Làm ít nhất ${half} câu khác nhau`, current: Math.min(seen, half), target: half, unlocked: seen >= half },
    { id: 'all', title: 'Phủ toàn bộ', description: 'Làm qua mọi câu trong ngân hàng', current: seen, target: mainIds.length, unlocked: mainIds.length > 0 && seen >= mainIds.length },
    { id: 'exam', title: 'Thuộc một đề', description: 'Mọi câu của một đề đều đúng ở lần gần nhất', current: bestExam, target: bestExamTotal, unlocked: bestExamTotal > 0 && bestExam >= bestExamTotal },
    { id: 'mock8', title: 'Thi thử ≥ 8 điểm', description: 'Bài thi thử từ 30 câu trở lên', current: Math.min(8, Math.floor(mockBest * 10) / 10), target: 8, unlocked: mockBest >= 8 },
    { id: 'clean', title: 'Sạch câu sai', description: 'Từng sai, giờ đã ôn hết câu sai', current: everWrong ? Math.max(0, 1 - Math.min(1, wrong.length)) : 0, target: 1, unlocked: everWrong && wrong.length === 0 },
    { id: 'streak', title: 'Học 3 ngày liền', description: 'Ôn bài 3 ngày liên tiếp', current: Math.min(streak, 3), target: 3, unlocked: streak >= 3 },
  ]
}
