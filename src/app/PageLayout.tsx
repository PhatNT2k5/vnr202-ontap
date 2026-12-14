import { Moon, Sparkles, Sun, Volume2, VolumeX, ZapOff } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { setSoundEnabled, soundEnabled, subscribeSound } from '../features/sound/sound'
import { setTheme, useTheme } from '../features/theme/theme'
import { setMotionEnabled, useReducedMotion } from '../lib/motion'
import { useSync } from '../features/sync/sync'
import { Logo } from './Logo'
import { NAV } from './nav'

function useSound() {
  return useSyncExternalStore(subscribeSound, soundEnabled, () => true)
}

function IconToggle({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="hover-wiggle grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-ink-soft shadow-[0_3px_0_var(--line-strong)] transition hover:-translate-y-0.5 hover:text-ink active:translate-y-0.5 active:shadow-none"
    >
      {children}
    </button>
  )
}

export function PageLayout({ active, children, focus }: { active: string; children: ReactNode; focus?: boolean }) {
  const theme = useTheme()
  const sound = useSound()
  const reduced = useReducedMotion()
  const syncStatus = useSync((s) => s.status)

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Bỏ qua điều hướng
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface/85 px-4 py-6 backdrop-blur lg:flex">
        <a href="#/" className="mb-8 flex items-center gap-3 px-2">
          <span className="hover-bob inline-flex">
            <Logo />
          </span>
          <span>
            <span className="block text-xl font-extrabold tracking-wide text-accent-ink">VNR202</span>
            <span className="block text-xs text-ink-soft">Ôn thi Lịch sử Đảng</span>
          </span>
        </a>
        <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
          {NAV.map((item) => {
            const on = item.path === active
            return (
              <a
                key={item.path}
                href={'#' + item.path}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'hover-wiggle flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.95rem] font-semibold transition',
                  on ? 'bg-good-bg text-accent-ink shadow-[inset_3px_0_0_var(--accent-to)]' : 'text-ink-soft hover:bg-surface-2 hover:text-ink',
                )}
              >
                <item.icon size={18} aria-hidden />
                {item.label}
                {item.path === '/sync' && syncStatus !== 'off' && (
                  <span
                    aria-label={`Trạng thái đồng bộ: ${syncStatus}`}
                    className={cn('ml-auto h-2 w-2 rounded-full', syncStatus === 'ok' ? 'bg-good' : syncStatus === 'syncing' ? 'bg-sign' : syncStatus === 'idle' ? 'bg-ink-faint' : 'bg-bad')}
                  />
                )}
              </a>
            )
          })}
        </nav>
        <div className="mt-auto rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-ink-soft">
          Nguồn đề: đề FE các kỳ trên fuexam.me (đáp án theo bình chọn của cộng đồng), đối chiếu giáo trình 2021. Chỉ dùng để ôn tập cá nhân.
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-canvas/80 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
            <a href="#/" className="flex items-center gap-2 lg:hidden">
              <Logo size={30} />
              <span className="text-lg font-extrabold tracking-wide text-accent-ink">VNR202</span>
            </a>
            <div className="ml-auto flex items-center gap-2">
              <IconToggle label={reduced ? 'Bật hiệu ứng chuyển động' : 'Tắt hiệu ứng chuyển động'} onClick={() => setMotionEnabled(reduced)}>
                {reduced ? <ZapOff size={18} /> : <Sparkles size={18} />}
              </IconToggle>
              <IconToggle label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} onClick={() => setSoundEnabled(!sound)}>
                {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </IconToggle>
              <IconToggle label={theme === 'dark' ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </IconToggle>
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className={cn('mx-auto max-w-6xl px-4 pb-28 pt-6 outline-none sm:px-6 lg:pb-12', focus && 'max-w-5xl')}>
          {children}
        </main>
      </div>

      <nav aria-label="Điều hướng nhanh" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.filter((n) => n.mobile).map((item) => {
            const on = item.path === active
            return (
              <li key={item.path}>
                <a
                  href={'#' + item.path}
                  aria-current={on ? 'page' : undefined}
                  className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors', on ? 'text-accent-ink' : 'text-ink-faint')}
                >
                  <item.icon size={20} aria-hidden className={on ? 'anim-badge' : undefined} key={on ? 'on' : 'off'} />
                  {item.short}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
