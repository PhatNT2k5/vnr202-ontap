import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design/index.css'
import { App } from './app/App'
import { initTheme } from './features/theme/theme'
import { initMotion } from './lib/motion'
import { registerPwa } from './features/pwa/pwa'
import { startAutoSync } from './features/sync/sync'
import { onIdle } from './lib/idle'

initTheme()
initMotion()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
onIdle(() => {
  void registerPwa()
  startAutoSync()
})
