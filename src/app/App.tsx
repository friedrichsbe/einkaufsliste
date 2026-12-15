import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useSettings } from '../data/hooks'
import { ensureSeed, updateSettings } from '../data/settings'
import { db } from '../data/db'
import { ImportSheet } from '../list/ImportSheet'
import { ADD_EVENTS, onAppAction } from './actions'
import { ListPage } from '../list/ListPage'
import { BarcodesPage } from '../settings/BarcodesPage'
import { ProductsPage } from '../settings/ProductsPage'
import { HistoryPage } from '../settings/HistoryPage'
import { SettingsPage } from '../settings/SettingsPage'
import { TemplatesPage } from '../settings/TemplatesPage'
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

/** Widget "+", launcher shortcuts and "Teilen an Korb" (src/app/actions.ts). */
function useAppActions(ready: boolean, onShare: (text: string) => void) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!ready) return
    return onAppAction((a) => {
      // Coming back via widget/shortcut: whatever sheet was left open is not what the user wants now.
      if (a.type !== 'share') document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close())
      navigate('/')
      if (a.type === 'add') {
        // A widget pinned to a list adds there: switch first, then let the list screen mount (coming from settings
        // or another list) before the add bar focuses, listens or scans.
        const event = ADD_EVENTS[a.mode ?? 'text']
        const id = a.listId
        void (async () => {
          if (id && (await db.lists.get(id))) await updateSettings({ lastListId: id })
          window.setTimeout(() => window.dispatchEvent(new Event(event)), 160)
        })()
      } else if (a.type === 'list') {
        const id = a.listId
        if (id) void db.lists.get(id).then((l) => l && updateSettings({ lastListId: id }))
      } else if (a.type === 'share') {
        onShare(a.text)
      }
    })
  }, [ready, navigate, onShare])
}

function Shell() {
  const [ready, setReady] = useState(false)
  const [shared, setShared] = useState<string | null>(null)
  useAppActions(ready, setShared)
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
    <>
      <Routes>
        <Route path="/" element={<ListPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/artikel" element={<ProductsPage />} />
        <Route path="/settings/barcodes" element={<BarcodesPage />} />
        <Route path="/settings/vorlagen" element={<TemplatesPage />} />
        <Route path="/verlauf" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ImportSheet text={shared} onClose={() => setShared(null)} />
    </>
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
