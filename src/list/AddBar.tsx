import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FOCUS_ADD_EVENT, START_SCAN_EVENT, START_VOICE_EVENT } from '../app/actions'
import { feedback } from '../app/feedback'
import {
  scanAvailable,
  scanNative,
  showKeyboard,
  speechAvailable,
  startSpeech,
  type SpeechSession,
} from '../app/platform'
import { findBarcode } from '../data/barcodes'
import { useTemplates } from '../data/hooks'
import { applyTemplate, removeAdded } from '../data/snapshots'
import { markUsed } from '../data/settings'
import { speechToLines } from '../domain/speech'
import type { Template } from '../domain/types'
import { addParsed, addText, type AddResult } from '../data/items'
import { frequent, suggest, type Suggestion } from '../data/products'
import { categorize } from '../domain/categorize'
import { formatQty, normalizeName, parseEntry } from '../domain/parse'
import type { Category, Product } from '../domain/types'
import { Buddy } from '../ui/Buddy'
import { IconBarcode, IconMic, IconPlus, IconTemplate } from '../ui/icons'
import { ScanSheet } from './ScanSheet'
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
  const [listening, setListening] = useState(false)
  const [canSpeak, setCanSpeak] = useState(false)
  const [canScan, setCanScan] = useState(false)
  const [scanStart, setScanStart] = useState<'camera' | string | null>(null)
  // Each scan gets a fresh sheet (key), so no state carries over.
  const [scanRun, setScanRun] = useState(0)
  const openScan = (start: 'camera' | string) => {
    setScanRun((n) => n + 1)
    setScanStart(start)
  }
  const [heard, setHeard] = useState('')
  const [level, setLevel] = useState<number | null>(null)
  const session = useRef<SpeechSession | null>(null)
  const templates = useTemplates() ?? []

  useEffect(() => {
    let alive = true
    void speechAvailable().then((ok) => alive && setCanSpeak(ok))
    void scanAvailable().then((ok) => alive && setCanScan(ok))
    return () => {
      alive = false
    }
  }, [])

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

  // Widget "+" / launcher shortcut: jump straight into typing. Widget mic / barcode: start listening or scanning.
  // The handlers read the latest listen/scan through a ref (they close over listId).
  const starters = useRef({ listen: () => {}, scan: () => {} })
  useEffect(() => {
    const focus = () => {
      input.current?.focus()
      showKeyboard()
    }
    const voice = () => starters.current.listen()
    const barcode = () => starters.current.scan()
    window.addEventListener(FOCUS_ADD_EVENT, focus)
    window.addEventListener(START_VOICE_EVENT, voice)
    window.addEventListener(START_SCAN_EVENT, barcode)
    return () => {
      window.removeEventListener(FOCUS_ADD_EVENT, focus)
      window.removeEventListener(START_VOICE_EVENT, voice)
      window.removeEventListener(START_SCAN_EVENT, barcode)
    }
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
    const entry = { name: s.name, qty: parsed.qty, unit: parsed.unit, note: parsed.note }
    reset()
    const r = await toast.guard(() => addParsed(listId, entry, s.categoryId))
    report(r ? [r] : [])
  }

  /** A barcode named before goes straight onto the list (with undo). */
  const addKnown = async (code: string) => {
    const known = await findBarcode(code)
    if (!known) return false
    setScanStart(null)
    const r = await toast.guard(() => addParsed(listId, parseEntry(known.name)))
    if (r) {
      onAdded([r])
      toast.undo(`Gescannt: ${r.name}`, () => void removeAdded([r]))
    }
    return true
  }

  /** Barcode: Android scans in the Google scanner first; the browser scans inside the sheet. */
  const scan = async () => {
    feedback('threshold')
    void markUsed('scan')
    const code = await toast.guard(() => scanNative())
    if (code === undefined) return
    if (code === null) {
      openScan('camera')
      return
    }
    if (!code || (await addKnown(code))) return
    openScan(code)
  }

  /** Template chip: everything from the template onto the list, with undo for what was new. */
  const insertTemplate = async (t: Template) => {
    void markUsed('template')
    const r = await toast.guard(() => applyTemplate(listId, t.id))
    if (!r?.length) return
    report(r)
    const fresh = r.filter((x) => x.kind === 'added').length
    toast.undo(`„${t.name}“: ${fresh} neu, ${r.length - fresh} schon drauf`, () => void removeAdded(r))
  }

  /** Mic: "Milch, zwei Eier und Butter" → three articles. The Korb listens in a bubble above the bar. */
  const listen = async () => {
    if (listening) {
      session.current?.stop()
      return
    }
    setListening(true)
    setHeard('')
    setLevel(null)
    feedback('threshold')
    void markUsed('voice')
    try {
      const transcript = await toast.guard(async () => {
        const s = await startSpeech({ onPartial: setHeard, onLevel: setLevel })
        session.current = s
        return s.done
      })
      const lines = speechToLines(transcript ?? '')
      if (!lines.length) {
        if (transcript) toast.show(`Nicht verstanden: „${transcript}“`)
        return
      }
      const r = await toast.guard(() => addText(listId, lines.join('\n')))
      if (r?.length) {
        report(r)
        toast.undo(`🎙 ${r.map((x) => x.name).join(', ')}`, () => void removeAdded(r))
      }
    } finally {
      session.current = null
      setListening(false)
    }
  }

  useEffect(() => {
    starters.current = {
      // From the widget: only start, never stop a session that is already running.
      listen: () => void (!listening && listen()),
      scan: () => void scan(),
    }
  })

  // Leaving the screen mid-sentence: stop the microphone.
  useEffect(() => () => session.current?.cancel(), [])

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
  const open = !listening && focused && (rows.length > 0 || chips.length > 0 || templates.length > 0)
  // Keep the input focused while tapping inside the panel (otherwise the keyboard flickers).
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault()

  return (
    <>
      <div className={`addbar-wrap${canScan && canSpeak ? ' two-tools' : ''}`}>
        <div className="addbar-inner">
          {listening && (
            <div
              className={`listen-panel${level === null ? ' no-level' : ''}`}
              style={{ ['--level' as string]: level ?? 0.4 }}
              role="status"
              aria-live="polite"
              onPointerDown={keepFocus}
              onMouseDown={keepFocus}
            >
              <Buddy mood="listening" />
              <div className="listen-side">
                <div className={`speech-bubble${heard ? '' : ' placeholder'}`}>
                  {heard || 'Ich höre … Was brauchst du?'}
                </div>
                <div className="listen-actions">
                  <button type="button" className="btn ghost small" onClick={() => session.current?.cancel()}>
                    Abbrechen
                  </button>
                  <button type="button" className="btn primary small" onClick={() => session.current?.stop()}>
                    Fertig
                  </button>
                </div>
              </div>
            </div>
          )}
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
                  {templates.length > 0 && (
                    <>
                      <div className="suggest-title">Vorlagen</div>
                      <div className="chips">
                        {templates.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className="chip template"
                            onClick={() => void insertTemplate(t)}
                          >
                            <IconTemplate />
                            {t.name}
                            <span className="chip-count">{t.items.length}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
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
                  void markUsed('multiline')
                  void toast
                    .guard(() => addText(listId, pasted))
                    .then((r) => {
                      if (r?.length) toast.show(`${r.length} Artikel hinzugefügt`)
                    })
                }}
              />
              {qtyLabel && <span className="qty addbar-qty">{qtyLabel}</span>}
              {!text && canScan && (
                <button
                  type="button"
                  className={`scan-btn${canSpeak ? ' with-mic' : ''}`}
                  aria-label="Barcode scannen"
                  onPointerDown={keepFocus}
                  onMouseDown={keepFocus}
                  onClick={(e) => {
                    e.preventDefault()
                    void scan()
                  }}
                >
                  <IconBarcode />
                </button>
              )}
              {!text && canSpeak && (
                <button
                  type="button"
                  className={`mic-btn${listening ? ' listening' : ''}`}
                  aria-label={listening ? 'Hört zu …' : 'Per Sprache hinzufügen'}
                  onPointerDown={keepFocus}
                  onMouseDown={keepFocus}
                  onClick={(e) => {
                    e.preventDefault()
                    void listen()
                  }}
                >
                  <IconMic />
                </button>
              )}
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
      {scanStart !== null && (
        <ScanSheet
          key={scanRun}
          start={scanStart}
          listId={listId}
          categories={categories}
          onClose={() => setScanStart(null)}
          onKnown={addKnown}
          onAdded={(r, name) => {
            report(r)
            toast.undo(`Gescannt: ${name}`, () => void removeAdded(r))
          }}
        />
      )}
    </>
  )
}
