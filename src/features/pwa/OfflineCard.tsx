import { CheckCircle2, Download, HardDriveDownload, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../design/components/Button'
import { Card, SectionTitle } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { ALL_QUESTIONS } from '../../data/catalog'
import { InstallGuide } from './InstallGuide'
import { useInstall } from './useInstall'

export const IMAGE_CACHE = 'source-images'
// Average size of a compressed source screenshot, used for the size hint.
const AVG_KB = 28

function allImageUrls(): string[] {
  const set = new Set<string>()
  for (const q of ALL_QUESTIONS) for (const s of q.sources) if (s.image) set.add(new URL(s.image, document.baseURI).href)
  return [...set]
}

async function cachedCount(): Promise<number> {
  if (!('caches' in window)) return 0
  const cache = await caches.open(IMAGE_CACHE)
  return (await cache.keys()).length
}

export function OfflineCard() {
  const install = useInstall()
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [guide, setGuide] = useState(false)
  const urls = allImageUrls()

  useEffect(() => {
    void cachedCount().then(setCount)
  }, [])

  const downloadAll = async () => {
    if (!('caches' in window)) {
      setError('Trình duyệt này không hỗ trợ lưu ảnh offline.')
      return
    }
    setError('')
    const cache = await caches.open(IMAGE_CACHE)
    const have = new Set((await cache.keys()).map((r) => r.url))
    const todo = urls.filter((u) => !have.has(u))
    setBusy({ done: 0, total: todo.length })
    let failed = 0
    for (let i = 0; i < todo.length; i += 6) {
      await Promise.all(
        todo.slice(i, i + 6).map(async (u) => {
          try {
            const res = await fetch(u)
            if (res.ok) await cache.put(u, res)
            else failed++
          } catch {
            failed++
          }
        }),
      )
      setBusy({ done: Math.min(todo.length, i + 6), total: todo.length })
    }
    setBusy(null)
    setCount(await cachedCount())
    if (failed) setError(`${failed} ảnh chưa tải được — thử lại khi mạng ổn định.`)
  }

  return (
    <Card>
      <SectionTitle eyebrow="App & offline" title="Dùng không cần mạng" />
      <ul className="mb-4 flex flex-col gap-2 text-sm text-ink-soft">
        <li className="flex items-center gap-2">
          <CheckCircle2 size={16} className="text-good" aria-hidden /> Toàn bộ câu hỏi và giải thích đã nằm sẵn trong app.
        </li>
        <li className="flex items-center gap-2">
          <HardDriveDownload size={16} className="text-info" aria-hidden /> Ảnh gốc đã lưu: <strong className="text-ink">{count ?? '…'}</strong>/{urls.length}
        </li>
      </ul>
      {busy && (
        <div className="mb-3">
          <ProgressBar value={busy.done} max={busy.total} label="Đang tải ảnh gốc" />
          <p className="mt-1 text-xs text-ink-faint">
            {busy.done}/{busy.total}
          </p>
        </div>
      )}
      {error && <p className="mb-3 text-sm text-bad">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => void downloadAll()} disabled={!!busy || count === urls.length} icon={<Download size={16} />}>
          Tải toàn bộ ảnh gốc (~{Math.round((urls.length * AVG_KB) / 1024)} MB)
        </Button>
        {!install.installed && (
          <Button
            size="sm"
            variant="ghost"
            icon={<Smartphone size={16} />}
            onClick={async () => {
              if (!(await install.prompt())) setGuide(true)
            }}
          >
            Cài app
          </Button>
        )}
      </div>
      <InstallGuide open={guide} onClose={() => setGuide(false)} />
    </Card>
  )
}
