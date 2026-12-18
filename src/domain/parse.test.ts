import { describe, expect, it } from 'vitest'
import { formatQty, parseEntry, splitLines, stepQty } from './parse'

describe('parseEntry', () => {
  it.each([
    ['Milch', { name: 'Milch' }],
    ['2 Milch', { name: 'Milch', qty: 2 }],
    ['2x Milch', { name: 'Milch', qty: 2 }],
    ['2 x Milch', { name: 'Milch', qty: 2 }],
    ['2xMilch', { name: 'Milch', qty: 2 }],
    ['Milch x2', { name: 'Milch', qty: 2 }],
    ['Milch 2x', { name: 'Milch', qty: 2 }],
    ['500g Hack', { name: 'Hack', qty: 500, unit: 'g' }],
    ['500 g Hack', { name: 'Hack', qty: 500, unit: 'g' }],
    ['Hack 500g', { name: 'Hack', qty: 500, unit: 'g' }],
    ['1,5 l Wasser', { name: 'Wasser', qty: 1.5, unit: 'l' }],
    ['3 Stk Äpfel', { name: 'Äpfel', qty: 3 }],
    ['2 Packungen Nudeln', { name: 'Nudeln', qty: 2, unit: 'Pck' }],
    ['6 Eier', { name: 'Eier', qty: 6 }],
    ['2 Bio Eier', { name: 'Bio Eier', qty: 2 }],
    ['½ kg Kartoffeln', { name: 'Kartoffeln', qty: 0.5, unit: 'kg' }],
    ['  Rote   Zwiebeln ', { name: 'Rote Zwiebeln' }],
    ['Pizza 4 Käse', { name: 'Pizza 4 Käse' }],
    ['7up', { name: '7up' }],
    ['Deo (WF)', { name: 'Deo', note: 'WF' }],
    ['2 Zahnpasta (Sulingen)', { name: 'Zahnpasta', qty: 2, note: 'Sulingen' }],
    ['Hack 500g (für Samstag)', { name: 'Hack', qty: 500, unit: 'g', note: 'für Samstag' }],
    ['(WF) Deo', { name: 'Deo', note: 'WF' }],
    ['Deo (WF', { name: 'Deo', note: 'WF' }],
    ['Deo (', { name: 'Deo' }],
    ['(WF)', { name: '(WF)' }],
  ])('%s', (input, expected) => {
    expect(parseEntry(input)).toEqual(expected)
  })
})

describe('splitLines', () => {
  it('strips list markers and blank lines', () => {
    expect(splitLines('- Milch\n• Brot\n\n[ ] Eier\n- [x] Butter\n1. Käse\n* Wurst')).toEqual([
      'Milch',
      'Brot',
      'Eier',
      'Butter',
      'Käse',
      'Wurst',
    ])
  })
})

describe('formatQty', () => {
  it('formats German numbers', () => {
    expect(formatQty(1.5, 'l')).toBe('1,5 l')
    expect(formatQty(2)).toBe('2')
    expect(formatQty()).toBe('')
  })
})

describe('stepQty', () => {
  it('steps by unit and clears at zero', () => {
    expect(stepQty(undefined, undefined, 1)).toBe(2)
    expect(stepQty(undefined, 'g', 1)).toBe(100)
    expect(stepQty(500, 'g', -1)).toBe(400)
    expect(stepQty(1.5, 'l', 1)).toBe(2)
    expect(stepQty(1, undefined, -1)).toBeUndefined()
    expect(stepQty(undefined, undefined, -1)).toBeUndefined()
  })
})
