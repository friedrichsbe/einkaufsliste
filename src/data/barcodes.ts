import { db } from './db'

/** The name the user chose for this barcode before, if any (Etappe 6). */
export async function findBarcode(code: string) {
  return db.barcodes.get(code)
}

export async function rememberBarcode(code: string, name: string) {
  await db.barcodes.put({ code, name: name.trim(), updatedAt: Date.now() })
}
