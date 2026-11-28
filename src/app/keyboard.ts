/**
 * Keeps the add bar above the on-screen keyboard. When the WebView resizes for the keyboard this stays 0; when it
 * only shrinks the visual viewport (edge-to-edge Android, iOS), --kb is the overlap and the bar moves up by it.
 */
export function trackKeyboard() {
  const vv = window.visualViewport
  if (!vv) return
  const root = document.documentElement
  const update = () => {
    const overlap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    // Ignore small differences (browser toolbars collapsing).
    const kb = overlap > 80 ? overlap : 0
    root.style.setProperty('--kb', `${Math.round(kb)}px`)
    root.classList.toggle('kb-open', kb > 0)
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()
}
