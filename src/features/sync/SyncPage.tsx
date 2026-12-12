import { Copy, KeyRound, Link2, LogOut, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../design/components/Button'
import { Card, SectionTitle } from '../../design/components/Card'
import { cn } from '../../lib/cn'
import { formatCode, isValidCode } from './code'
import { createSyncCode, joinSyncCode, leaveSync, syncNow, useSync } from './sync'

const STATUS: Record<string, string> = {
  off: 'Chưa bật',
  idle: 'Chờ đồng bộ',
  syncing: 'Đang đồng bộ…',
  ok: 'Đã đồng bộ',
  error: 'Lỗi',
  disabled: 'Máy chủ chưa bật',
  offline: 'Đang offline',
}

export default function SyncPage() {
  const config = useSync((s) => s.config)
  const status = useSync((s) => s.status)
  const message = useSync((s) => s.message)
  const [input, setInput] = useState('')
  const [copied, setCopied] = useState(false)
  const busy = status === 'syncing'

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="eyebrow mb-1">Không cần tài khoản</p>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Đồng bộ giữa các máy</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">Tạo một mã 8 ký tự trên máy này rồi nhập mã đó ở máy khác. Ai có mã đều đọc và ghi được tiến độ, nên đừng chia sẻ công khai. Mã hết hạn nếu một năm không dùng.</p>
      </header>

      <Card className="max-w-2xl">
        <div className="mb-4 flex items-center gap-2 text-sm">
          <span className={cn('h-2.5 w-2.5 rounded-full', status === 'ok' ? 'bg-good' : status === 'syncing' ? 'bg-sign' : status === 'off' || status === 'idle' ? 'bg-ink-faint' : 'bg-bad')} aria-hidden />
          <span className="font-semibold">{STATUS[status]}</span>
          {config && <span className="text-ink-faint">· lần cuối {new Date(config.lastSyncedAt).toLocaleString('vi-VN')}</span>}
        </div>
        {message && <p className={cn('mb-4 rounded-lg p-3 text-sm', status === 'error' || status === 'disabled' ? 'bg-bad-bg text-bad' : 'bg-info-bg text-info')}>{message}</p>}

        {config ? (
          <div className="flex flex-col gap-4">
            <SectionTitle eyebrow="Mã của bạn" title={<span className="font-mono text-3xl tracking-[0.2em]">{formatCode(config.code)}</span>} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<Copy size={16} />}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(formatCode(config.code))
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                  } catch {
                    setCopied(false)
                  }
                }}
              >
                {copied ? 'Đã chép' : 'Chép mã'}
              </Button>
              <Button size="sm" icon={<RefreshCw size={16} />} onClick={() => void syncNow()} disabled={busy}>
                Đồng bộ ngay
              </Button>
              <Button variant="ghost" size="sm" icon={<LogOut size={16} />} onClick={leaveSync}>
                Ngừng đồng bộ trên máy này
              </Button>
            </div>
            <p className="text-xs text-ink-faint">Tự đồng bộ khi bạn làm xong câu, khi mở lại app và mỗi phút.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            <section>
              <h2 className="mb-2 flex items-center gap-2 font-bold">
                <KeyRound size={18} className="text-accent-ink" aria-hidden /> Máy đầu tiên
              </h2>
              <p className="mb-3 text-sm text-ink-soft">Tạo mã mới từ tiến độ hiện tại.</p>
              <Button onClick={() => void createSyncCode()} disabled={busy}>
                Tạo mã
              </Button>
            </section>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (isValidCode(input)) void joinSyncCode(input)
              }}
            >
              <h2 className="mb-2 flex items-center gap-2 font-bold">
                <Link2 size={18} className="text-info" aria-hidden /> Máy khác
              </h2>
              <label className="mb-3 block text-sm text-ink-soft" htmlFor="sync-code">
                Nhập mã dạng XXXX-XXXX. Tiến độ hai máy sẽ được gộp, không mất dữ liệu.
              </label>
              <div className="flex gap-2">
                <input
                  id="sync-code"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="XXXX-XXXX"
                  maxLength={9}
                  autoComplete="off"
                  className="h-11 w-36 rounded-xl border-2 border-line bg-surface px-3 font-mono uppercase tracking-widest text-ink"
                />
                <Button type="submit" variant="ghost" disabled={!isValidCode(input) || busy}>
                  Kết nối
                </Button>
              </div>
            </form>
          </div>
        )}
      </Card>
    </div>
  )
}
