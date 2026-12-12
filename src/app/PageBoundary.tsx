import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  resetKey?: string
}
interface State {
  error: Error | null
}

/** One failing page must not take the whole app down. */
export class PageBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Surface in devtools; there is no remote logging in this offline app.
    console.error('Page crashed', error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="block-card mx-auto max-w-lg p-6 text-center">
        <p className="eyebrow mb-2">Có lỗi xảy ra</p>
        <h2 className="mb-2 text-lg font-bold">Trang này gặp sự cố</h2>
        <p className="mb-4 text-sm text-ink-soft">Tiến độ của bạn vẫn an toàn. Thử tải lại trang hoặc quay về tổng quan.</p>
        <div className="flex justify-center gap-3">
          <button type="button" className="voxel-btn voxel-ghost h-10 px-4 text-sm" onClick={() => this.setState({ error: null })}>
            Thử lại
          </button>
          <a href="#/" className="voxel-btn voxel-primary h-10 px-4 text-sm">
            Về tổng quan
          </a>
        </div>
      </div>
    )
  }
}
