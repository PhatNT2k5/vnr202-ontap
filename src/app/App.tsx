import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { useRoute } from '../lib/router'
import { HomePage } from '../features/home/HomePage'
import { ExamsPage } from '../features/exams/ExamsPage'
import { ChaptersPage } from '../features/chapters/ChaptersPage'
import { ExtraPage } from '../features/extra/ExtraPage'
import { MidtermPage } from '../features/midterm/MidtermPage'
import { TimelinePage } from '../features/timeline/TimelinePage'
import { SetupPage } from '../features/setup/SetupPage'
import { QuizPage } from '../features/quiz/QuizPage'
import { NoticeStrip } from './NoticeStrip'
import { PageBoundary } from './PageBoundary'
import { PageLayout } from './PageLayout'
import { activeNav, resolvePath } from './nav'
import { Toasts } from './Toasts'

const StatsPage = lazy(() => import('../features/stats/StatsPage'))
const SyncPage = lazy(() => import('../features/sync/SyncPage'))

function Loading() {
  return <div className="py-20 text-center text-sm text-ink-soft">Đang tải…</div>
}

export function App() {
  const route = useRoute()
  const { path, redirected } = resolvePath(route.path)

  useEffect(() => {
    if (redirected) {
      const qs = route.params.toString()
      window.location.replace('#' + path + (qs ? '?' + qs : ''))
    }
  }, [redirected, path, route.params])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])

  let page: ReactNode
  let notice = true
  switch (path) {
    case '/exams':
      page = <ExamsPage />
      break
    case '/chapters':
      page = <ChaptersPage />
      break
    case '/extra':
      page = <ExtraPage />
      break
    case '/midterm':
      page = <MidtermPage />
      break
    case '/timeline':
      page = <TimelinePage />
      break
    case '/setup':
      page = <SetupPage params={route.params} />
      notice = false
      break
    case '/quiz':
      page = <QuizPage params={route.params} />
      notice = false
      break
    case '/stats':
      page = <StatsPage />
      break
    case '/sync':
      page = <SyncPage />
      break
    default:
      page = <HomePage />
  }

  return (
    <PageLayout active={activeNav(path, route.params)} focus={path === '/quiz'}>
      {notice && <NoticeStrip />}
      <PageBoundary resetKey={path + '?' + route.params.toString()}>
        <Suspense fallback={<Loading />}>
          {/* keyed by route so each page plays its entrance */}
          <div key={path} className="anim-page">
            {page}
          </div>
        </Suspense>
      </PageBoundary>
      <Toasts />
    </PageLayout>
  )
}
