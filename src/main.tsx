import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/mona-sans/wdth.css'
import './fonts/currency.css'
import './styles.css'
import { App } from './App'
import { stayFresh } from './lib/fresh'
import { SessionProvider } from './lib/session'

if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
stayFresh()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter><SessionProvider><App /></SessionProvider></BrowserRouter>
  </StrictMode>,
)
