import { db } from '../data/db'
import { dispatchAppAction } from './actions'
import { addText, setChecked } from '../data/items'
import { getSettings, updateSettings } from '../data/settings'

/**
 * Dev server only (`npm run dev`, then `/?demo` or `/?demo=done&theme=dark`): fills the current list with sample
 * articles so screenshots and design work start from a realistic state. Never part of a production build.
 */
let seeded = false

export async function maybeSeedDemo() {
  // StrictMode runs the shell effect twice in dev: seed once.
  if (!import.meta.env.DEV || seeded) return
  seeded = true
  const params = new URLSearchParams(location.search)
  const mode = params.get('demo')
  if (mode === null) return
  const theme = params.get('theme')
  if (theme === 'light' || theme === 'dark') await updateSettings({ theme })
  const listId = (await getSettings()).lastListId
  if (!listId) return
  await db.items.where({ listId }).delete()
  if (mode !== 'empty') {
    const results = await addText(
      listId,
      'Bananen\n6 Eier\n2 Milch\nHafermilch\n500g Hackfleisch\nVollkornbrot\nSpülmittel\nErdbeermarmelade\n1,5 l Cola',
    )
    const toCheck = mode === 'done' ? results : results.filter((_, i) => i === 1 || i === 5)
    for (const r of toCheck) await setChecked(r.id, true)
  }
  // Simulate the native launch actions: ?demo&share=… ("Teilen an Korb") or ?demo&action=add (widget "+").
  const shared = params.get('share')
  if (shared) dispatchAppAction({ type: 'share', text: shared })
  if (params.get('action') === 'add') dispatchAppAction({ type: 'add' })
}
