import { BarChart3, BookOpenCheck, CalendarClock, ClipboardCheck, FileStack, Home, Layers, RefreshCw, type LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  short: string
  icon: LucideIcon
  mobile: boolean
}

export const NAV: NavItem[] = [
  { path: '/', label: 'Tổng quan', short: 'Tổng quan', icon: Home, mobile: true },
  { path: '/exams', label: 'Đề thi', short: 'Đề thi', icon: FileStack, mobile: true },
  { path: '/midterm', label: 'Giữa kỳ', short: 'Giữa kỳ', icon: ClipboardCheck, mobile: false },
  { path: '/chapters', label: 'Chặng lịch sử', short: 'Chặng', icon: Layers, mobile: true },
  { path: '/timeline', label: 'Mốc thời gian', short: 'Mốc', icon: CalendarClock, mobile: true },
  { path: '/extra', label: 'Bộ bổ sung', short: 'Bổ sung', icon: BookOpenCheck, mobile: false },
  { path: '/stats', label: 'Thống kê', short: 'Thống kê', icon: BarChart3, mobile: true },
  { path: '/sync', label: 'Đồng bộ', short: 'Đồng bộ', icon: RefreshCw, mobile: false },
]

export const KNOWN_PATHS = new Set(['/', '/exams', '/midterm', '/chapters', '/timeline', '/extra', '/stats', '/sync', '/setup', '/quiz'])

/** Old URLs kept alive for installed apps / bookmarks. */
const LEGACY: Record<string, string> = {
  '/home': '/',
  '/de-thi': '/exams',
  '/giua-ky': '/midterm',
  '/pt': '/midterm',
  '/chuong': '/chapters',
  '/topics': '/chapters',
  '/moc-thoi-gian': '/timeline',
  '/thong-ke': '/stats',
  '/practice': '/setup',
}

export function resolvePath(path: string): { path: string; redirected: boolean } {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path
  if (KNOWN_PATHS.has(clean)) return { path: clean, redirected: clean !== path }
  if (LEGACY[clean]) return { path: LEGACY[clean], redirected: true }
  return { path: '/', redirected: true }
}

/** Which nav entry is highlighted for a route (quiz/setup belong to their origin). */
export function activeNav(path: string, params: URLSearchParams): string {
  if (path === '/quiz' || path === '/setup') {
    const mode = params.get('mode')
    if (mode === 'exam' || (mode === 'mock' && params.get('exam'))) return '/exams'
    if (mode === 'chapter') return '/chapters'
    if (mode === 'extra') return '/extra'
    if (mode === 'midterm') return '/midterm'
    if (mode === 'timeline') return '/timeline'
    return '/'
  }
  return path
}
