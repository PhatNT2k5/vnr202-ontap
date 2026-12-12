/**
 * Turn .cache/bank.json (from build_bank.py) + scripts/data/overrides.json into the
 * app's data files: src/data/bank/main.json, bank/extra.json, exams.json, manifest.json.
 *
 *   npm run data:migrate
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Exam, ExtraSet, Letter, Manifest, Question, QuestionSource } from '../src/data/types'
import type { Overrides, RawBank, RawQuestion } from './lib/bank-types'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(ROOT, 'src', 'data')
const LETTERS: Letter[] = ['A', 'B', 'C', 'D']

const REASON_TEXT: Record<string, string> = {
  'no-votes': 'chưa có ai xác nhận đáp án',
  'single-vote': 'chỉ có một lượt xác nhận',
  tie: 'các lượt xác nhận chia đều',
  'too-few-letters': 'thiếu đáp án cho câu chọn nhiều',
}

function readJson<T>(path: string): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch (err) {
    throw new Error(`Cannot read ${path}: ${(err as Error).message}`)
  }
}

function reasonNote(reasons: string[]): string {
  const parts = reasons.map((r) => (r.startsWith('low-agreement') ? 'ý kiến chưa thống nhất' : (REASON_TEXT[r] ?? r)))
  return parts.length ? `Đáp án chưa chắc chắn: ${parts.join(', ')}.` : ''
}

function toQuestion(raw: RawQuestion, ov: Overrides, examIds: Set<string>): Question {
  const text = ov.text[raw.id]
  const options: Partial<Record<Letter, string>> = {}
  raw.options.slice(0, 4).forEach((o, i) => {
    const letter = LETTERS[i]
    options[letter] = text?.options?.[letter] ?? o
  })
  const fix = ov.answers[raw.id]
  const answer = (fix ? fix.answer : raw.answer).filter((l): l is Letter => (LETTERS as string[]).includes(l)).sort()
  const uncertain = fix ? Boolean(fix.uncertain) : raw.uncertain
  const note = fix ? [fix.note, `Nguồn: ${fix.source}.`].filter(Boolean).join(' ') : reasonNote(raw.reasons)

  const sources: QuestionSource[] = raw.sources
    .filter((s) => examIds.has(s.exam))
    .map((s) => {
      // optionMap: letter in that exam -> canonical letter. Show the answer as that exam printed it.
      const back = Object.fromEntries(Object.entries(s.optionMap).map(([orig, canon]) => [canon, orig]))
      return {
        exam: s.exam,
        number: s.number,
        image: s.image ?? '',
        answer: answer.map((a) => back[a] ?? a).sort().join(''),
      }
    })
  return {
    id: raw.id,
    exams: [...new Set(sources.map((s) => s.exam))],
    question: text?.question ?? raw.question,
    options,
    answer,
    uncertain,
    note,
    image: sources.find((s) => s.image)?.image ?? '',
    sources,
    chapter: ov.chapters[raw.id] ?? raw.chapter,
  }
}

function optionsAfterText(raw: RawQuestion, ov: Overrides): string[] {
  const text = ov.text[raw.id]
  return raw.options.slice(0, 4).map((o, i) => text?.options?.[LETTERS[i]] ?? o)
}

function normalize(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Fold each duplicate into its canonical question: its sources move over (option letters
 * remapped by option text) and every exam that listed the duplicate lists the canonical id.
 */
function applyMerges(bank: RawBank, ov: Overrides): RawBank {
  const merge = ov.merge ?? {}
  const byId = new Map(bank.questions.map((q) => [q.id, q]))
  const questions = bank.questions.map((q) => ({ ...q, sources: [...q.sources] }))
  const target = new Map(questions.map((q) => [q.id, q]))
  for (const [dupId, canonId] of Object.entries(merge)) {
    const dup = byId.get(dupId)
    const canon = target.get(canonId)
    if (!dup || !canon) throw new Error(`overrides.merge: unknown id ${dup ? canonId : dupId}`)
    const canonOptions = optionsAfterText(canon, ov).map(normalize)
    const dupToCanon: Record<string, string> = {}
    optionsAfterText(dup, ov).forEach((o, i) => {
      const j = canonOptions.indexOf(normalize(o))
      if (j < 0) throw new Error(`overrides.merge: option "${o}" of ${dupId} not found in ${canonId}`)
      dupToCanon[LETTERS[i]] = LETTERS[j]
    })
    for (const src of dup.sources) {
      const optionMap = Object.fromEntries(Object.entries(src.optionMap).map(([orig, d]) => [orig, dupToCanon[d] ?? d]))
      canon.sources.push({ ...src, optionMap })
    }
  }
  const resolve = (id: string): string => merge[id] ?? id
  return {
    questions: questions.filter((q) => !(q.id in merge)),
    exams: bank.exams.map((e) => ({ ...e, questionIds: [...new Set(e.questionIds.map(resolve))] })),
  }
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

/** Per-question and per-exam-order checksums: catch silent edits and reordering. */
function buildChecksums(questions: Question[], exams: Exam[], sets: ExtraSet[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const q of questions) out[`q:${q.id}`] = sha256(JSON.stringify(q)).slice(0, 16)
  for (const e of exams) out[`exam:${e.id}`] = sha256(e.questionIds.join(',')).slice(0, 16)
  for (const s of sets) out[`set:${s.id}`] = sha256(s.questionIds.join(',')).slice(0, 16)
  return out
}

function write(path: string, value: unknown): void {
  writeFileSync(path, JSON.stringify(value, null, 1) + '\n', 'utf8')
}

function main(): void {
  const bankPath = join(ROOT, '.cache', 'bank.json')
  if (!existsSync(bankPath)) throw new Error('Missing .cache/bank.json — run scripts/build_bank.py first.')
  const ov = readJson<Overrides>(join(ROOT, 'scripts', 'data', 'overrides.json'))
  const bank = applyMerges(readJson<RawBank>(bankPath), ov)
  const excluded = new Set(ov.exclude)

  const mainExams = bank.exams.filter((e) => e.source !== 'funnycode.vn')
  const extraExams = bank.exams.filter((e) => e.source === 'funnycode.vn')
  const mainExamIds = new Set(mainExams.map((e) => e.id))
  const allExamIds = new Set(bank.exams.map((e) => e.id))

  const inMain = new Set(mainExams.flatMap((e) => e.questionIds))
  const main: Question[] = []
  const extra: Question[] = []
  for (const raw of bank.questions) {
    if (excluded.has(raw.id)) continue
    if (inMain.has(raw.id)) main.push(toQuestion(raw, ov, mainExamIds))
    else extra.push(toQuestion(raw, ov, allExamIds))
  }
  const kept = new Set([...main, ...extra].map((q) => q.id))

  const exams: Exam[] = mainExams.map((e) => ({
    id: e.id,
    code: e.code,
    title: e.title,
    questionIds: e.questionIds.filter((id) => kept.has(id)),
  }))
  const sets: ExtraSet[] = extraExams.map((e) => ({
    id: e.id,
    title: e.code,
    subtitle: `${e.title} · ${e.questionIds.length} câu`,
    questionIds: e.questionIds.filter((id) => kept.has(id)),
  }))

  write(join(DATA, 'bank', 'main.json'), main)
  write(join(DATA, 'bank', 'extra.json'), { questions: extra, sets })
  write(join(DATA, 'exams.json'), exams)
  const perChapter: Record<string, number> = {}
  for (const q of main) perChapter[q.chapter] = (perChapter[q.chapter] ?? 0) + 1
  const manifest: Manifest = {
    version: 1,
    examCount: exams.length,
    totalSlots: exams.reduce((n, e) => n + e.questionIds.length, 0),
    uniqueQuestions: main.length,
    perChapter,
    extraQuestions: extra.length,
    checksums: buildChecksums([...main, ...extra], exams, sets),
  }
  write(join(DATA, 'manifest.json'), manifest)
  process.stdout.write(
    `main=${main.length} extra=${extra.length} exams=${exams.length} sets=${sets.length} uncertain=${main.filter((q) => q.uncertain).length}\n`,
  )
}

main()
