import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App'
import { initPwa } from './app/pwa'
import { trackKeyboard } from './app/keyboard'

initPwa()
trackKeyboard()
// Android app only. __NATIVE__ is a build-time constant: the web build drops this branch and every Capacitor import.
if (__NATIVE__) void import('./native/initNative').then((m) => m.initNative())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
