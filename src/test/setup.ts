import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { KorbDb, setDatabase } from '../data/db'

// Every test gets a fresh, isolated IndexedDB.
let counter = 0
beforeEach(() => {
  setDatabase(new KorbDb(`test-${++counter}-${Math.random()}`))
})

afterEach(() => {
  cleanup()
})
