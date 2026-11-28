import { describe, expect, it } from 'vitest'
import { parseEntry } from './parse'
import { speechToLines } from './speech'

describe('speechToLines', () => {
  it.each([
    ['Milch, zwei Eier und Butter', ['Milch', '2 Eier', 'Butter']],
    ['ich brauche noch Brot und Käse', ['Brot', 'Käse']],
    ['ein Kilo Kartoffeln und 500 Gramm Hackfleisch', ['1 kg Kartoffeln', '500 g Hackfleisch']],
    ['zwei Liter Milch sowie eine Packung Nudeln', ['2 l Milch', '1 Pck Nudeln']],
    ['Bananen', ['Bananen']],
    ['eine halbe Gurke', ['½ Gurke']],
    ['Spülmittel. Klopapier. Zahnpasta', ['Spülmittel', 'Klopapier', 'Zahnpasta']],
    ['', []],
    // Speech engines rarely set commas: a number starts the next article.
    ['3 Packungen Brot 5 Äpfel und 2 Liter Milch', ['3 Pck Brot', '5 Äpfel', '2 l Milch']],
    ['Milch zwei Eier eine Gurke', ['Milch', '2 Eier', '1 Gurke']],
    ['Brot eine halbe Gurke', ['Brot', '½ Gurke']],
    ['1,5 Liter Milch und Butter', ['1,5 l Milch', 'Butter']],
    ['Mehl Type 405 und Zucker', ['Mehl Type 405', 'Zucker']],
  ])('%s', (input, expected) => {
    expect(speechToLines(input)).toEqual(expected)
  })

  it('feeds the normal parser', () => {
    const lines = speechToLines('drei Dosen Tomaten und anderthalb Liter Wasser')
    expect(lines.map(parseEntry)).toEqual([
      { name: 'Tomaten', qty: 3, unit: 'Dose' },
      { name: 'Wasser', qty: 1.5, unit: 'l' },
    ])
  })
})
