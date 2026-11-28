import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FOCUS_ADD_EVENT } from '../app/actions'
import { showKeyboard } from '../app/platform'
import { addParsed, addText, type AddResult } from '../data/items'
import { frequent, suggest, type Suggestion } from '../data/products'
import { categorize } from '../domain/categorize'
import { formatQty, normalizeName, parseEntry } from '../domain/parse'
import type { Category, Product } from '../domain/types'
import { IconPlus } from '../ui/icons'
import { useToast } from '../ui/toastContext'

interface Props {
  listId: string
  products: Product[]
  categories: Category[]
  /** nameKeys open on the list right now: not suggested again. */
  openKeys: Set<string>
  onAdded: (results: AddResult[]) => void
}

function highlight(name: string, query: string): ReactNode {
  const i = name.toLocaleLowerCase('de-DE').indexOf(query.toLocaleLowerCase('de-DE'))
  if (i < 0 || !query) return name
  return (
    <>
      {name.slice(0, i)}
      <mark>{name.slice(i, i + query.length)}</mark>
      {name.slice(i + query.length)}
    </>
  )
}

/** Thumb-zone input with live suggestions (docs/DESIGN.md §5.2). Focus stays in the field after adding. */
export function AddBar({ listId, products, categories, openKeys, onAdded }: Props) {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const [hl, setHl] = useState(-1)

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const parsed = useMemo(() => parseEntry(text), [text])
  const query = parsed.name.trim()
  const typedKey = normalizeName(query)

  const rows = useMemo(() => {
    if (!query) return []
    const s = suggest(query, products, openKeys, 7)
    const exact = s.some((x) => x.key === typedKey) || openKeys.has(typedKey)
    const known = products.find((p) => p.nameKey === typedKey)
    const own: Suggestion = {
      name: query.charAt(0).toLocaleUpperCase('de-DE') + query.slice(1),
      key: typedKey,
      categoryId: known?.categoryId ?? categorize(query),
      source: 'catalog',
    }
    return exact ? s : [{ ...own, isNew: true }, ...s]
  }, [query, typedKey, products, openKeys])
  const chips = useMemo(() => (query ? [] : frequent(products, openKeys)), [query, products, openKeys])

  const refocus = () => input.current?.focus()

  // Widget "+" / launcher shortcut: jump straight into typing.
  useEffect(() => {
    const focus = () => {
      input.current?.focus()
      showKeyboard()
    }
    window.addEventListener(FOCUS_ADD_EVENT, focus)
    return () => window.removeEventListener(FOCUS_ADD_EVENT, focus)
  }, [])

  // Clear the field right away (before the write finishes): fast typists keep typing the next article.
  const reset = () => {
    setText('')
    setHl(-1)
    refocus()
  }
  const report = (results: AddResult[] | undefined) => {
    if (results?.length) onAdded(results)
  }

  const pick = async (s: Suggestion) => {
    const entry = { name: s.name, qty: parsed.qty, unit: parsed.unit }
    reset()
    const r = await toast.guard(() => addParsed(listId, entry, s.categoryId))
    report(r ? [r] : [])
  }

  const submit = async () => {
    if (hl >= 0 && rows[hl]) return pick(rows[hl])
    // Read the field itself, not the last render: Enter can arrive before React re-rendered the typed text.
    const entry = parseEntry(input.current?.value ?? text)
    if (!entry.name) return
    if (input.current) input.current.value = ''
    reset()
    const r = await toast.guard(() => addParsed(listId, entry))
    report(r ? [r] : [])
  }

  const qtyLabel =
    parsed.qty !== undefined ? (parsed.unit ? formatQty(parsed.qty, parsed.unit) : `${formatQty(parsed.qty)} ×`) : ''
  const open = focused && (rows.length > 0 || chips.length > 0)
  // Keep the input focused while tapping inside the panel (otherwise the keyboard flickers).
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault()

  return (
    <div className="addbar-wrap">
      <div className="addbar-inner">
        {open && (
          <div
            className="suggest"
            onPointerDown={keepFocus}
            onMouseDown={keepFocus}
            role="listbox"
            aria-label="Vorschläge"
          >
            {query ? (
              rows.map((s, i) => {
                const cat = catById.get(s.categoryId)
                const isNew = 'isNew' in s
                return (
                  <button
                    key={`${s.key}-${isNew ? 'new' : s.source}`}
                    type="button"
                    role="option"
                    aria-selected={i === hl}
                    className={`suggest-row${isNew ? ' new' : ''}${i === hl ? ' hl' : ''}`}
                    onClick={() => void pick(s)}
                  >
                    <span className="dot" style={{ ['--c' as string]: cat?.color }} />
                    <span className="s-name">{isNew ? `„${s.name}“ hinzufügen` : highlight(s.name, query)}</span>
                    <span className="s-cat">{cat?.name}</span>
                  </button>
                )
              })
            ) : (
              <>
                <div className="suggest-title">Oft gekauft</div>
                <div className="chips">
                  {chips.map((s) => (
                    <button key={s.key} type="button" className="chip" onClick={() => void pick(s)}>
                      <span className="dot" style={{ ['--c' as string]: catById.get(s.categoryId)?.color }} />
                      {s.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        <form
          className="addbar"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <label className="addbar-field">
            <span className="visually-hidden">Artikel hinzufügen</span>
            <input
              ref={input}
              className="field"
              value={text}
              placeholder="Artikel hinzufügen …"
              enterKeyHint="done"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => {
                setText(e.target.value)
                setHl(-1)
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setHl((h) => Math.min(rows.length - 1, h + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setHl((h) => Math.max(-1, h - 1))
                } else if (e.key === 'Escape') {
                  if (text) setText('')
                  else input.current?.blur()
                }
              }}
              onPaste={(e) => {
                // A single-line input would swallow the line breaks: several lines = several articles.
                const pasted = e.clipboardData.getData('text')
                if (!/\r?\n/.test(pasted.trim())) return
                e.preventDefault()
                reset()
                void toast
                  .guard(() => addText(listId, pasted))
                  .then((r) => {
                    if (r?.length) toast.show(`${r.length} Artikel hinzugefügt`)
                  })
              }}
            />
            {qtyLabel && <span className="qty addbar-qty">{qtyLabel}</span>}
          </label>
          <button
            type="submit"
            className="add-btn"
            aria-label="Hinzufügen"
            onPointerDown={keepFocus}
            onMouseDown={keepFocus}
            onClick={(e) => {
              // Enter in the field also lands here (implicit submission): judge by the field, not the last render.
              if (!input.current?.value.trim()) {
                e.preventDefault()
                refocus()
              }
            }}
          >
            <IconPlus />
          </button>
        </form>
      </div>
    </div>
  )
}
