import { useCallback, useEffect, useRef, useState } from 'react'
import { feedback } from '../app/feedback'
import { WEB_BARCODE_FORMATS } from '../app/platform'
import { lookupBarcode } from '../app/productLookup'
import { rememberBarcode } from '../data/barcodes'
import { addParsed, type AddResult } from '../data/items'
import { isValidBarcode, nameSuggestions, productLabel } from '../domain/barcode'
import { categorize } from '../domain/categorize'
import { parseEntry } from '../domain/parse'
import type { Category } from '../domain/types'
import { Sheet } from '../ui/Sheet'
import { useToast } from '../ui/toastContext'

type Step =
  | { kind: 'camera' }
  | { kind: 'manual'; note?: string }
  | { kind: 'looking'; code: string }
  | { kind: 'name'; code: string; suggestions: string[]; label?: string; note?: string }

interface Props {
  /** 'camera': scan in the sheet (browser). A code: look it up (Android scanned it already). Mounted per scan. */
  start: 'camera' | string
  listId: string
  categories: Category[]
  onClose: () => void
  onAdded: (results: AddResult[], name: string) => void
  /** A code the user named before: the parent adds it straight away. */
  onKnown: (code: string) => Promise<boolean>
}

interface Detector {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>
}

/** Camera preview with BarcodeDetector (Chrome on Android); stops the camera when unmounted. */
function CameraScan({ onCode, onFail }: { onCode: (code: string) => void; onFail: (note: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const done = useRef(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let alive = true
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
    const run = async () => {
      if (!BD) throw new Error('no detector')
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      if (!alive || !video.current) return
      video.current.srcObject = stream
      await video.current.play()
      const detector = new BD({ formats: WEB_BARCODE_FORMATS })
      const tick = async () => {
        if (!alive || done.current || !video.current) return
        try {
          const found = await detector.detect(video.current)
          const code = found.map((f) => f.rawValue).find(isValidBarcode)
          if (code && !done.current) {
            done.current = true
            onCode(code)
            return
          }
        } catch {
          // frame not ready yet
        }
        timer = window.setTimeout(() => void tick(), 220)
      }
      void tick()
    }
    run().catch(() => alive && onFail('Kamera nicht verfügbar – tipp die Zahlen unter dem Strichcode ein.'))
    return () => {
      alive = false
      window.clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onCode, onFail])

  return (
    <div className="scan-cam">
      <video ref={video} muted playsInline />
      <div className="scan-frame" aria-hidden="true" />
    </div>
  )
}

/**
 * Barcode → article (docs/ROADMAP.md, Etappe 6): look the code up, propose a short name, let the user fix it, add it
 * and remember the name for this code.
 */
export function ScanSheet({ start, listId, categories, onClose, onAdded, onKnown }: Props) {
  const toast = useToast()
  const [step, setStep] = useState<Step>(() =>
    start === 'camera' ? { kind: 'camera' } : { kind: 'looking', code: start },
  )
  const [name, setName] = useState('')
  const [manual, setManual] = useState('')
  const busy = useRef(false)
  // Latest callback without making the lookup (and the camera effect) depend on the parent's renders.
  const known = useRef(onKnown)
  useEffect(() => {
    known.current = onKnown
  }, [onKnown])

  const lookup = useCallback(async (code: string) => {
    if (await known.current(code)) return
    setStep({ kind: 'looking', code })
    const r = await lookupBarcode(code)
    if (r.kind === 'found') {
      const suggestions = nameSuggestions(r.product)
      setName(suggestions[0] ?? '')
      setStep({ kind: 'name', code, suggestions, label: productLabel(r.product) })
    } else {
      setName('')
      setStep({
        kind: 'name',
        code,
        suggestions: [],
        note:
          r.kind === 'offline'
            ? 'Keine Verbindung zur Produktdatenbank. Wie heißt das? Korb merkt es sich für diesen Code.'
            : 'Diesen Code kennt die Produktdatenbank nicht. Wie heißt das? Korb merkt es sich.',
      })
    }
  }, [])

  // Android scanned already: look the code up once.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || start === 'camera') return
    started.current = true
    void lookup(start)
  }, [start, lookup])

  const onCode = useCallback(
    (code: string) => {
      feedback('check')
      void lookup(code)
    },
    [lookup],
  )
  const onFail = useCallback((note: string) => setStep({ kind: 'manual', note }), [])

  const add = async (code: string) => {
    const entry = parseEntry(name)
    if (!entry.name || busy.current) return
    busy.current = true
    const r = await toast.guard(async () => {
      const res = await addParsed(listId, entry)
      await rememberBarcode(code, entry.name)
      return res
    })
    busy.current = false
    if (r) onAdded([r], entry.name)
    onClose()
  }

  const category = categories.find((c) => c.id === categorize(parseEntry(name).name))

  return (
    <Sheet open title="Barcode scannen" onClose={onClose}>
      {step.kind === 'camera' && (
        <>
          <CameraScan onCode={onCode} onFail={onFail} />
          <p className="scan-hint">Halte den Strichcode in den Rahmen.</p>
          <div className="sheet-actions">
            <button type="button" className="btn ghost" onClick={() => setStep({ kind: 'manual' })}>
              Code eintippen
            </button>
          </div>
        </>
      )}

      {step.kind === 'manual' && (
        <form
          className="scan-form"
          onSubmit={(e) => {
            e.preventDefault()
            const code = manual.replace(/\D/g, '')
            if (!isValidBarcode(code)) {
              toast.show('Das ist kein gültiger Strichcode (8 oder 13 Ziffern).')
              return
            }
            void lookup(code)
          }}
        >
          {step.note && <p className="scan-hint">{step.note}</p>}
          <input
            className="field"
            inputMode="numeric"
            placeholder="Ziffern unter dem Strichcode"
            aria-label="Barcode-Nummer"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            autoFocus
          />
          <div className="sheet-actions">
            <button type="submit" className="btn primary">
              Suchen
            </button>
          </div>
        </form>
      )}

      {step.kind === 'looking' && (
        <div className="scan-looking" role="status">
          <span className="spinner" aria-hidden="true" />
          Suche Produkt {step.code} …
        </div>
      )}

      {step.kind === 'name' && (
        <form
          className="scan-form"
          onSubmit={(e) => {
            e.preventDefault()
            void add(step.code)
          }}
        >
          {step.label ? (
            <p className="scan-found">
              <span className="scan-code">{step.code}</span>
              {step.label}
            </p>
          ) : (
            <p className="scan-hint">{step.note}</p>
          )}
          <label className="scan-label" htmlFor="scan-name">
            Auf die Liste als
          </label>
          <div className="scan-name">
            <input
              id="scan-name"
              className="field"
              value={name}
              placeholder="z. B. Milch"
              onChange={(e) => setName(e.target.value)}
              autoFocus={!step.suggestions.length}
              enterKeyHint="done"
            />
            {category && name.trim() && (
              <span className="scan-cat">
                <span className="dot" style={{ ['--c' as string]: category.color }} />
                {category.name}
              </span>
            )}
          </div>
          {step.suggestions.length > 1 && (
            <div className="chips scan-chips">
              {step.suggestions.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={s === name} onClick={() => setName(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <p className="scan-note">Beim nächsten Scan dieses Codes landet der Name direkt auf der Liste.</p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => setStep({ kind: 'camera' })}
              hidden={start !== 'camera'}
            >
              Nochmal scannen
            </button>
            <button type="submit" className="btn primary" disabled={!name.trim()}>
              Hinzufügen
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
