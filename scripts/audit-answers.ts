/**
 * Write docs/data-audit.md: how each answer was decided and which ones remain unsure.
 *   npm run data:audit
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Overrides, RawBank } from './lib/bank-types'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const bank = JSON.parse(readFileSync(join(ROOT, '.cache', 'bank.json'), 'utf8')) as RawBank
const ov = JSON.parse(readFileSync(join(ROOT, 'scripts', 'data', 'overrides.json'), 'utf8')) as Overrides

// Duplicates folded into another question (overrides.merge) and excluded ids are not in the app.
const dropped = new Set([...Object.keys(ov.merge ?? {}), ...ov.exclude])
const questions = bank.questions.filter((q) => !dropped.has(q.id))

const lines: string[] = ['# Kiểm tra đáp án', '']
const total = questions.length
const fixed = questions.filter((q) => ov.answers[q.id])
const changed = fixed.filter((q) => ov.answers[q.id].answer.join('') !== q.answer.join(''))
const open = questions.filter((q) => (ov.answers[q.id] ? ov.answers[q.id].uncertain : q.uncertain))

lines.push(
  `- Tổng số câu không trùng: **${total}**`,
  `- Đáp án lấy theo bình chọn trong phần bình luận của đề (gộp mọi đề có cùng câu), đáp án kèm bộ đề funnycode tính 3 phiếu, đáp án ghi sẵn trên ảnh chụp đề tính 2 phiếu.`,
  `- Câu đã đối chiếu thêm với giáo trình / nguồn khác: **${fixed.length}** (đổi đáp án: **${changed.length}**)`,
  `- Câu vẫn chưa chắc chắn: **${open.length}**`,
  '',
  '## Đã đối chiếu',
  '',
  '| Câu | Bình chọn | Đáp án dùng | Nguồn |',
  '|---|---|---|---|',
)
for (const q of fixed) {
  const o = ov.answers[q.id]
  const votes = Object.entries(q.votes).map(([l, n]) => `${l}:${n}`).join(' ') || '—'
  lines.push(`| ${q.id} — ${q.question.slice(0, 70).replace(/\|/g, '/')} | ${votes} | ${o.answer.join('')} | ${o.source.replace(/\|/g, '/')} |`)
}
lines.push('', '## Chưa chắc chắn', '')
for (const q of open) {
  const votes = Object.entries(q.votes).map(([l, n]) => `${l}:${n}`).join(' ') || 'không có'
  lines.push(`- **${q.id}** ${q.question} — bình chọn ${votes}; đang dùng ${q.answer.join('') || '?'}`)
}
mkdirSync(join(ROOT, 'docs'), { recursive: true })
writeFileSync(join(ROOT, 'docs', 'data-audit.md'), lines.join('\n') + '\n', 'utf8')
process.stdout.write(`audit: ${total} questions, ${fixed.length} checked, ${open.length} open\n`)
