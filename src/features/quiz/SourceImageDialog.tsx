import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { Dialog } from '../../design/components/Dialog'
import type { Question } from '../../data/types'
import { cn } from '../../lib/cn'

export function SourceImageDialog({ question, open, onClose }: { question: Question; open: boolean; onClose: () => void }) {
  const sources = question.sources.filter((s) => s.image)
  const [tab, setTab] = useState(0)
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const current = sources[Math.min(tab, sources.length - 1)]

  return (
    <Dialog open={open} onClose={onClose} title="Ảnh gốc trong đề" wide>
      {sources.length === 0 ? (
        <p className="text-sm text-ink-soft">Câu này không có ảnh gốc.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Các đề chứa câu này" className="mb-4 flex flex-wrap gap-2">
            {sources.map((s, i) => (
              <button
                key={s.exam + s.number}
                type="button"
                role="tab"
                aria-selected={i === tab}
                onClick={() => setTab(i)}
                className={cn('rounded-lg px-3 py-1.5 text-xs font-semibold', i === tab ? 'bg-accent text-on-accent' : 'bg-surface-3 text-ink-soft hover:text-ink')}
              >
                {s.exam} · Câu {s.number}
              </button>
            ))}
          </div>
          {current && (
            <div role="tabpanel">
              {failed[current.image] ? (
                <div className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 py-12 text-sm text-ink-soft">
                  <ImageOff size={28} aria-hidden />
                  Không tải được ảnh (có thể đang offline và ảnh chưa được lưu).
                </div>
              ) : (
                <img
                  src={current.image}
                  alt={`Ảnh gốc câu ${current.number} đề ${current.exam}`}
                  className="w-full rounded-xl border border-line bg-white"
                  loading="lazy"
                  onError={() => setFailed((f) => ({ ...f, [current.image]: true }))}
                />
              )}
              <p className="mt-2 text-xs text-ink-faint">
                Đáp án theo đề này: <strong>{current.answer || 'không rõ'}</strong> (thứ tự phương án có thể khác bản trong app).
              </p>
            </div>
          )}
        </>
      )}
    </Dialog>
  )
}
