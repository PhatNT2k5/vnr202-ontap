import { createStore, useStore } from 'zustand'

interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
  update: (() => Promise<void>) | null
  quizActive: boolean
}

export const pwaStore = createStore<PwaState>()(() => ({ needRefresh: false, offlineReady: false, update: null, quizActive: false }))

export function usePwa<T>(sel: (s: PwaState) => T): T {
  return useStore(pwaStore, sel)
}

export function setQuizActive(active: boolean): void {
  pwaStore.setState({ quizActive: active })
}

export async function registerPwa(): Promise<void> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return
  try {
    const { registerSW } = await import('virtual:pwa-register')
    const updateSW = registerSW({
      onNeedRefresh() {
        pwaStore.setState({ needRefresh: true, update: () => updateSW(true) })
      },
      onOfflineReady() {
        pwaStore.setState({ offlineReady: true })
      },
    })
  } catch (err) {
    console.warn('Service worker registration failed', err)
  }
}
