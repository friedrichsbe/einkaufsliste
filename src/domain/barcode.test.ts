import { describe, expect, it } from 'vitest'
import { cleanProductName, isValidBarcode, nameSuggestions, productLabel } from './barcode'

describe('isValidBarcode', () => {
  it.each([
    ['3017620422003', true], // Nutella EAN-13
    ['4006381333931', true],
    ['4006381333932', false], // wrong check digit
    ['036000291452', true], // UPC-A
    ['96385074', true], // EAN-8
    ['12345', false],
    ['abcdefghijklm', false],
  ])('%s → %s', (code, ok) => {
    expect(isValidBarcode(code)).toBe(ok)
  })
})

describe('cleanProductName', () => {
  it('drops brand, pack size and fat percentage', () => {
    expect(cleanProductName('Weihenstephan Frische Alpenmilch 3,5 % 1 l', 'Weihenstephan')).toBe('Frische Alpenmilch')
    expect(cleanProductName('Barilla Spaghetti 500g', 'Barilla')).toBe('Spaghetti')
    expect(cleanProductName('Coca-Cola Zero 6 x 1,5 L', 'Coca-Cola')).toBe('Zero')
  })
})

describe('nameSuggestions', () => {
  it('offers the catalogue name first', () => {
    expect(
      nameSuggestions({
        product_name: 'Frische Alpenmilch 3,5% Fett',
        brands: 'Weihenstephan',
        generic_name_de: 'Pasteurisierte Vollmilch',
      }),
    ).toEqual(['Milch', 'Frische Alpenmilch Fett', 'Pasteurisierte Vollmilch'])
  })

  it('keeps a product that is named after its brand', () => {
    expect(
      nameSuggestions({ product_name: 'Nutella', brands: 'Ferrero, Nutella', generic_name_de: 'Nuss-Nougat-Creme' }),
    ).toEqual(['Nutella', 'Nuss-Nougat-Creme'])
  })

  it('prefers the German name', () => {
    expect(nameSuggestions({ product_name: 'Butter', product_name_de: 'Süßrahmbutter', brands: 'Kerrygold' })[0]).toBe(
      'Butter',
    )
  })

  it('is empty when nothing is known', () => {
    expect(nameSuggestions({})).toEqual([])
  })
})

describe('productLabel', () => {
  it('joins name, brand and quantity', () => {
    expect(productLabel({ product_name: 'Frische Alpenmilch', brands: 'Weihenstephan', quantity: '1 l' })).toBe(
      'Frische Alpenmilch · Weihenstephan · 1 l',
    )
    expect(productLabel({ product_name: 'Nutella', brands: 'Ferrero, Nutella', quantity: '400 g e' })).toBe(
      'Nutella · Ferrero · 400 g',
    )
  })
})
