import { db } from './db'

/** The name the user chose for this barcode before, if any (Etappe 6). */
export async function findBarcode(code: string) {
  return db.barcodes.get(code)
}

export async function rememberBarcode(code: string, name: string) {
  await db.barcodes.put({ code, name: name.trim(), updatedAt: Date.now() })
}

export async function renameBarcode(code: string, name: string) {
  const clean = name.trim()
  if (!clean) return
  await db.barcodes.update(code, { name: clean, updatedAt: Date.now() })
}

export async function deleteBarcode(code: string) {
  const entry = await db.barcodes.get(code)
  await db.barcodes.delete(code)
  return entry
}
