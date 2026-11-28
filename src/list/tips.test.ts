import { describe, expect, it } from 'vitest'
import { eligibleTips, pickTip, TIPS } from './tips'

describe('tips', () => {
  it('have unique ids', () => {
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length)
  })

  it('drop tips for features already used', () => {
    const ids = eligibleTips(['voice', 'pet'], true).map((t) => t.id)
    expect(ids).not.toContain('voice')
    expect(ids).not.toContain('pet')
    expect(ids).toContain('swipe-check')
  })

  it('keep Android-only tips out of the web app', () => {
    expect(eligibleTips([], false).some((t) => t.nativeOnly)).toBe(false)
    expect(eligibleTips([], true).some((t) => t.nativeOnly)).toBe(true)
  })

  it('never repeat the current tip', () => {
    for (let i = 0; i < 50; i++) {
      expect(pickTip([], false, 'qty', () => i / 50)?.id).not.toBe('qty')
    }
  })

  it('prefer tips for untried features', () => {
    let feature = 0
    const n = 2000
    let seed = 1
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < n; i++) if (pickTip([], false, undefined, rnd)?.feature) feature++
    const pool = eligibleTips([], false)
    const share = pool.filter((t) => t.feature).length / pool.length
    expect(feature / n).toBeGreaterThan(share)
  })

  it('still return something when every feature was used', () => {
    const allFeatures = TIPS.flatMap((t) => (t.feature ? [t.feature] : []))
    expect(pickTip(allFeatures, false)?.feature).toBeUndefined()
  })
})
