/**
 * Things the outside world asks the app to do (widget "+", launcher shortcuts, "Teilen an Korb").
 * The native layer (src/native/korbBridge.ts) dispatches; the app shell handles them. An action that arrives before
 * the shell listens (cold start) waits in `queued`.
 */
/** How an add from a widget starts: keyboard, microphone or barcode scanner. */
export type AddMode = 'text' | 'voice' | 'scan'

export type AppAction =
  | { type: 'add'; mode?: AddMode; listId?: string | null }
  | { type: 'list'; listId: string | null }
  | { type: 'share'; text: string }

type Handler = (a: AppAction) => void

let handler: Handler | null = null
let queued: AppAction[] = []

export function dispatchAppAction(action: AppAction) {
  if (handler) handler(action)
  else queued.push(action)
}

export function onAppAction(h: Handler): () => void {
  handler = h
  const waiting = queued
  queued = []
  waiting.forEach(h)
  return () => {
    if (handler === h) handler = null
  }
}

/** The add bar listens for these: grab focus (and the keyboard), start the microphone, start the scanner. */
export const FOCUS_ADD_EVENT = 'korb:focus-add'
export const START_VOICE_EVENT = 'korb:start-voice'
export const START_SCAN_EVENT = 'korb:start-scan'

export const ADD_EVENTS: Record<AddMode, string> = {
  text: FOCUS_ADD_EVENT,
  voice: START_VOICE_EVENT,
  scan: START_SCAN_EVENT,
}
