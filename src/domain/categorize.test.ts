import { describe, expect, it } from 'vitest'
import { categorize } from './categorize'

describe('categorize', () => {
  it.each([
    ['Milch', 'dairy'],
    ['milch', 'dairy'],
    ['Vollmilch', 'dairy'],
    ['Bio Vollmilch', 'dairy'],
    ['Bananen', 'produce'],
    ['Banane', 'produce'],
    ['Tomate', 'produce'],
    ['Kirschtomaten', 'produce'],
    ['Wildreis', 'staples'],
    ['Reis', 'staples'],
    ['Erdbeermarmelade', 'breakfast'],
    ['Hähnchenschenkel', 'meat'],
    ['Hähnchenflügel', 'meat'],
    ['Bergkäse', 'dairy'],
    ['Orangensaft', 'drinks'],
    ['Multivitaminsaft', 'drinks'],
    ['Klopapier', 'drugstore'],
    ['Spülmaschinentabs', 'household'],
    ['Vanilleeis', 'frozen'],
    ['Pfefferminztee', 'breakfast'],
    ['Schokolade', 'snacks'],
    ['Zartbitterschokolade', 'snacks'],
    ['Brötchen', 'bakery'],
    ['Olivenöl', 'staples'],
    ['Glühwürmchen-Dings', 'other'],
    ['', 'other'],
  ])('%s → %s', (name, expected) => {
    expect(categorize(name)).toBe(expected)
  })
})
