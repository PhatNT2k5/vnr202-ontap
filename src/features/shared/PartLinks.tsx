import { CheckCircle2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { partCount, splitParts } from '../quiz/parts'

interface Props {
  ids: string[]
  done: Set<number>
  params: Record<string, string | number>
}

/** Part chips "Phần 1 · 20 câu" with a tick when the part is completed. */
export function PartLinks({ ids, done, params }: Props) {
  const n = partCount(ids.length)
  if (n <= 1) return null
  const parts = splitParts(ids)
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Các phần">
      {parts.map((p, i) => {
        const ok = done.has(i + 1)
        return (
          <li key={i}>
            <a
              href={href('/quiz', { ...params, part: i + 1 })}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
                ok ? 'border-good-line bg-good-bg text-good' : 'border-line bg-surface-2 text-ink-soft hover:border-grass hover:text-ink',
              )}
            >
              {ok && <CheckCircle2 size={12} aria-hidden />}
              Phần {i + 1} · {p.length} câu
            </a>
          </li>
        )
      })}
    </ul>
  )
}
