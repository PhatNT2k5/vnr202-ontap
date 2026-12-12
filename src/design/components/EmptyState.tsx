import type { ReactNode } from 'react'
import { IsoCube } from './Pill'

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-6 py-10 text-center">
      <div className="flex gap-1">
        <IsoCube />
        <IsoCube top="var(--sign)" left="var(--sign-deep)" right="var(--dirt)" />
        <IsoCube />
      </div>
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="max-w-md text-sm text-ink-soft">{children}</div>}
      {action}
    </div>
  )
}
