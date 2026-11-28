import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCategories, useProducts } from '../data/hooks'
import { deleteProduct, productScore, resetProducts } from '../data/products'
import { normalizeName } from '../domain/parse'
import { IconBack, IconX } from '../ui/icons'
import { useToast } from '../ui/toastContext'

/** Remembered articles: what feeds suggestions and the learned categories. */
export function ProductsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const products = useProducts()
  const categories = useCategories()
  const [q, setQ] = useState('')
  const catById = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])

  const shown = useMemo(() => {
    const key = normalizeName(q)
    return (products ?? [])
      .filter((p) => !key || p.nameKey.includes(key))
      .sort((a, b) => productScore(b) - productScore(a))
  }, [products, q])

  if (!products) return null

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => navigate('/settings')}>
          <IconBack />
        </button>
        <h1 className="page-title">Gelernte Artikel</h1>
      </header>
      <main className="settings">
        {products.length > 0 ? (
          <>
            <input
              className="field search"
              type="search"
              placeholder="Suchen …"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Artikel suchen"
            />
            <div className="card">
              {shown.map((p) => {
                const cat = catById.get(p.categoryId)
                return (
                  <div key={p.nameKey} className="card-row">
                    <span className="dot" style={{ ['--c' as string]: cat?.color }} />
                    <span className="grow">
                      {p.name}
                      <span className="sub">
                        {cat?.name ?? 'Sonstiges'} · {p.useCount}× gekauft
                      </span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${p.name} vergessen`}
                      onClick={() => void deleteProduct(p.nameKey)}
                    >
                      <IconX />
                    </button>
                  </div>
                )
              })}
            </div>
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  if (!confirm('Alle gelernten Artikel vergessen? Listen bleiben erhalten.')) return
                  void resetProducts().then(() => toast.show('Gelernte Artikel zurückgesetzt'))
                }}
              >
                Alle vergessen
              </button>
            </div>
          </>
        ) : (
          <p className="about">Noch nichts gelernt. Jeder Artikel, den du hinzufügst, wird hier gemerkt.</p>
        )}
      </main>
    </div>
  )
}
