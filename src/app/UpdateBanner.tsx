import { applyPwaUpdate, useUpdateAvailable } from './pwa'

export function UpdateBanner() {
  const available = useUpdateAvailable()
  if (!available) return null
  return (
    <div className="banner" role="status">
      <span>Eine neue Version ist bereit.</span>
      <button type="button" className="btn primary small" onClick={applyPwaUpdate}>
        Aktualisieren
      </button>
    </div>
  )
}
