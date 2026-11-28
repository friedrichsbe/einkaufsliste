import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useSettings } from '../data/hooks'
import { ensureSeed } from '../data/settings'
import { ListPage } from '../list/ListPage'
import { ProductsPage } from '../settings/ProductsPage'
import { SettingsPage } from '../settings/SettingsPage'
import { ToastProvider } from '../ui/Toast'
import { maybeSeedDemo } from './demo'
import { setFeedbackPrefs } from './feedback'

function useTheme(theme: 'system' | 'light' | 'dark') {
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      root.dataset.theme = dark ? 'dark' : 'light'
      try {
        localStorage.setItem('korb-theme', theme) // index.html applies it before the first paint
      } catch {
        // storage unavailable — only the first paint is affected
      }
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

function Shell() {
  const [ready, setReady] = useState(false)
  const settings = useSettings()
  useTheme(settings?.theme ?? 'system')

  const reducedMotion = settings?.reducedMotion ?? false
  const haptics = settings?.haptics ?? true
  const sounds = settings?.sounds ?? false
  useEffect(() => {
    setFeedbackPrefs({ reducedMotion, haptics, sounds })
    document.documentElement.classList.toggle('reduce-motion', reducedMotion)
  }, [reducedMotion, haptics, sounds])

  useEffect(() => {
    void ensureSeed()
      .then(maybeSeedDemo)
      .then(() => setReady(true))
  }, [])

  if (!ready || !settings) return null
  return (
    <Routes>
      <Route path="/" element={<ListPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/settings/artikel" element={<ProductsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </HashRouter>
  )
}
