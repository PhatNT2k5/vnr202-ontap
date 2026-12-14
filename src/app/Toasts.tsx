import { RefreshCw, WifiOff, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePwa, pwaStore } from '../features/pwa/pwa'

/** Update / offline-ready toasts. Never reloads by itself while a quiz is running. */
export function Toasts() {
  const needRefresh = usePwa((s) => s.needRefresh)
  const offlineReady = usePwa((s) => s.offlineReady)
  const quizActive = usePwa((s) => s.quizActive)
  const update = usePwa((s) => s.update)
  const [hideReady, setHideReady] = useState(false)

  useEffect(() => {
    if (!offlineReady) return
    const t = window.setTimeout(() => setHideReady(true), 6000)
    return () => window.clearTimeout(t)
  }, [offlineReady])

  return (
    <div className="pointer-events-none fixed bottom-24 right-4 z-40 flex w-[min(360px,calc(100%-2rem))] flex-col gap-2 lg:bottom-6">
      {needRefresh && (
        <div role="status" className="block-card anim-toast pointer-events-auto flex items-center gap-3 p-3 text-sm">
          <RefreshCw size={18} className="text-info" aria-hidden />
          <span className="flex-1">{quizActive ? 'Có bản mới — cập nhật sau khi làm xong bài.' : 'Có bản cập nhật mới.'}</span>
          <button type="button" className="voxel-btn voxel-primary h-8 px-3 text-xs" onClick={() => void update?.()} disabled={!update}>
            Cập nhật
          </button>
          <button type="button" aria-label="Ẩn" className="text-ink-faint" onClick={() => pwaStore.setState({ needRefresh: false })}>
            <X size={16} />
          </button>
        </div>
      )}
      {offlineReady && !hideReady && (
        <div role="status" className="block-card anim-toast pointer-events-auto flex items-center gap-3 p-3 text-sm">
          <WifiOff size={18} className="text-accent-ink" aria-hidden />
          <span className="flex-1">Sẵn sàng offline — ôn bài cả khi mất mạng.</span>
          <button type="button" aria-label="Ẩn" className="text-ink-faint" onClick={() => setHideReady(true)}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
