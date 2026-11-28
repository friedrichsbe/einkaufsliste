/**
 * Things the outside world asks the app to do (widget "+", launcher shortcuts, "Teilen an Korb").
 * The native layer (src/native/korbBridge.ts) dispatches; the app shell handles them. An action that arrives before
 * the shell listens (cold start) waits in `queued`.
 */
export type AppAction = { type: 'add' } | { type: 'list'; listId: string | null } | { type: 'share'; text: string }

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

/** The add bar listens for this to grab focus (and the keyboard). */
export const FOCUS_ADD_EVENT = 'korb:focus-add'
