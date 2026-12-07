import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'
import { I18nProvider } from './lib/i18n'
import { bootData } from './lib/appStatus'
import { initFlagFont } from './lib/flagFont'
import { afterPaint } from './lib/afterPaint'

initFlagFont()

// autoUpdate: a new service worker activates immediately and the page reloads into it. (A
// "prompt" worker waits for every old tab to close, which left returning visitors on a stale build.)
registerSW({ immediate: true })

// The dataset is fetched after the first paint so it does not delay it (see afterPaint).
void afterPaint().then(bootData)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
)
