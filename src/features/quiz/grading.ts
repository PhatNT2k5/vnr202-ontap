import type { Letter, Question } from '../../data/types'

export function isMulti(q: Pick<Question, 'answer'>): boolean {
  return q.answer.length > 1
}

export function isCorrect(q: Pick<Question, 'answer'>, picked: readonly Letter[] | undefined): boolean {
  if (!picked || picked.length !== q.answer.length) return false
  const want = new Set(q.answer)
  return picked.every((l) => want.has(l))
}

export interface Grade {
  total: number
  answered: number
  correct: number
  wrongIds: string[]
  blankIds: string[]
}

export function gradeAll(questions: readonly Question[], answers: Record<string, Letter[] | undefined>): Grade {
  let answered = 0
  let correct = 0
  const wrongIds: string[] = []
  const blankIds: string[] = []
  for (const q of questions) {
    const a = answers[q.id]
    if (!a || a.length === 0) {
      blankIds.push(q.id)
      continue
    }
    answered++
    if (isCorrect(q, a)) correct++
    else wrongIds.push(q.id)
  }
  return { total: questions.length, answered, correct, wrongIds, blankIds }
}

export function toggleLetter(current: readonly Letter[], letter: Letter): Letter[] {
  return current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter].sort()
}

export function verdict(score10: number): { tone: 'great' | 'ok' | 'sad'; text: string } {
  if (score10 >= 8) return { tone: 'great', text: 'Xuất sắc! Hòn đảo của bạn đang mọc thêm nhà cao tầng.' }
  if (score10 >= 6.5) return { tone: 'great', text: 'Khá lắm! Ôn thêm câu sai là chắc điểm cao.' }
  if (score10 >= 5) return { tone: 'ok', text: 'Đạt rồi, nhưng còn sát nút. Làm lại câu sai ngay nhé.' }
  return { tone: 'sad', text: 'Chưa đạt. Đừng nản — ôn theo từng chặng rồi thử lại.' }
}
