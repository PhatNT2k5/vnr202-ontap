/**
 * Integrity checks for the shipped data. Exits non-zero on any error.
 *   npm run data:verify   (also runs first in `npm test`)
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Exam, ExtraSet, Manifest, Question } from '../src/data/types'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(ROOT, 'src', 'data')
const errors: string[] = []
const warnings: string[] = []

function read(rel: string): string {
  return readFileSync(join(DATA, rel), 'utf8')
}

function norm(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const main = JSON.parse(read('bank/main.json')) as Question[]
const extra = JSON.parse(read('bank/extra.json')) as { questions: Question[]; sets: ExtraSet[] }
const exams = JSON.parse(read('exams.json')) as Exam[]
const midterm = JSON.parse(read('bank/midterm.json')) as { questions: Question[]; sets: ExtraSet[] }
const manifest = JSON.parse(read('manifest.json')) as Manifest

const all = [...main, ...extra.questions]
// Midterm questions get the same structural checks but live outside the manifest (built by build_midterm.py).
const checked = [...all, ...midterm.questions]
const ids = new Set<string>()
const fingerprints = new Map<string, string>()
for (const q of checked) {
  if (ids.has(q.id)) errors.push(`duplicate id ${q.id}`)
  ids.add(q.id)
  const letters = Object.keys(q.options)
  if (letters.length < 2) errors.push(`${q.id}: fewer than 2 options`)
  for (const [l, t] of Object.entries(q.options)) if (!t || !t.trim()) errors.push(`${q.id}: empty option ${l}`)
  if (!q.question.trim()) errors.push(`${q.id}: empty question`)
  if (q.answer.length === 0) errors.push(`${q.id}: no answer`)
  for (const a of q.answer) if (!letters.includes(a)) errors.push(`${q.id}: answer ${a} not among options`)
  if (![0, 1, 2, 3, 4].includes(q.chapter)) errors.push(`${q.id}: bad chapter ${q.chapter}`)
  if (q.uncertain && !q.note) warnings.push(`${q.id}: uncertain without note`)
  for (const s of q.sources) if (s.image && !existsSync(join(ROOT, 'public', s.image))) errors.push(`${q.id}: missing image ${s.image}`)
  const fp = norm(q.question) + '|' + Object.values(q.options).map((o) => norm(o ?? '')).sort().join('|')
  const prev = fingerprints.get(fp)
  if (prev) errors.push(`${q.id}: same question and options as ${prev}`)
  fingerprints.set(fp, q.id)
}

const mainIds = new Set(main.map((q) => q.id))
for (const e of exams) {
  if (new Set(e.questionIds).size !== e.questionIds.length) errors.push(`exam ${e.id}: repeated question`)
  for (const id of e.questionIds) if (!mainIds.has(id)) errors.push(`exam ${e.id}: unknown question ${id}`)
}
for (const s of extra.sets) for (const id of s.questionIds) if (!ids.has(id)) errors.push(`extra ${s.id}: unknown question ${id}`)
const midtermIds = new Set(midterm.questions.map((q) => q.id))
// A set may reuse an FE-bank question instead of copying it.
for (const s of midterm.sets) for (const id of s.questionIds) if (!midtermIds.has(id) && !mainIds.has(id)) errors.push(`midterm ${s.id}: unknown question ${id}`)
const midtermUsed = new Set(midterm.sets.flatMap((s) => s.questionIds))
for (const q of midterm.questions) if (!midtermUsed.has(q.id)) errors.push(`${q.id}: midterm question in no set`)
const used = new Set(exams.flatMap((e) => e.questionIds))
for (const q of main) if (!used.has(q.id)) errors.push(`${q.id}: main question in no exam`)

const sha = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 16)
const expected = new Map(Object.entries(manifest.checksums))
const actual = new Map<string, string>()
for (const q of all) actual.set(`q:${q.id}`, sha(JSON.stringify(q)))
for (const e of exams) actual.set(`exam:${e.id}`, sha(e.questionIds.join(',')))
for (const s of extra.sets) actual.set(`set:${s.id}`, sha(s.questionIds.join(',')))
for (const [k, v] of actual) {
  const want = expected.get(k)
  if (!want) errors.push(`manifest has no checksum for ${k} — run npm run data:migrate`)
  else if (want !== v) errors.push(`checksum mismatch for ${k} (edited or reordered without migrate)`)
}
for (const k of expected.keys()) if (!actual.has(k)) errors.push(`manifest lists ${k} which no longer exists`)
const perChapter: Record<string, number> = {}
for (const q of main) perChapter[q.chapter] = (perChapter[q.chapter] ?? 0) + 1
for (const k of new Set([...Object.keys(perChapter), ...Object.keys(manifest.perChapter)]))
  if ((perChapter[k] ?? 0) !== (manifest.perChapter[k] ?? 0)) errors.push(`chapter ${k}: ${perChapter[k] ?? 0} questions, manifest says ${manifest.perChapter[k] ?? 0}`)
const slots = exams.reduce((n, e) => n + e.questionIds.length, 0)
if (manifest.totalSlots !== slots) errors.push(`manifest totalSlots ${manifest.totalSlots} != ${slots}`)
if (manifest.uniqueQuestions !== main.length) errors.push(`manifest uniqueQuestions ${manifest.uniqueQuestions} != ${main.length}`)
if (manifest.examCount !== exams.length) errors.push(`manifest examCount ${manifest.examCount} != ${exams.length}`)
if (manifest.extraQuestions !== extra.questions.length) errors.push(`manifest extraQuestions mismatch`)

for (const name of ['why', 'option-notes', 'tips']) {
  const data = JSON.parse(read(`explain/${name}.json`)) as Record<string, unknown>
  for (const id of Object.keys(data)) if (!ids.has(id) && !id.startsWith('tl-')) warnings.push(`explain/${name}.json: unknown question ${id}`)
}
const why = JSON.parse(read('explain/why.json')) as Record<string, unknown>
const missingWhy = main.filter((q) => !why[q.id]).length
if (missingWhy) warnings.push(`${missingWhy}/${main.length} main questions have no explanation yet`)
for (const q of midterm.questions) if (!why[q.id]) errors.push(`${q.id}: midterm question without explanation — run npm run data:explain`)

for (const w of warnings.slice(0, 20)) process.stdout.write(`warn: ${w}\n`)
if (warnings.length > 20) process.stdout.write(`warn: …and ${warnings.length - 20} more\n`)
if (errors.length) {
  for (const e of errors.slice(0, 50)) process.stderr.write(`error: ${e}\n`)
  process.stderr.write(`verify-data: ${errors.length} error(s)\n`)
  process.exit(1)
}
process.stdout.write(`verify-data: ok — ${main.length} main, ${extra.questions.length} extra, ${midterm.questions.length} midterm, ${exams.length} exams\n`)
