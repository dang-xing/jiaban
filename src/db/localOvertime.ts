import { openDB, type DBSchema } from 'idb'

export interface LocalOvertimeRecord {
  id?: number
  ownerKey: string
  startAt: number
  endAt: number
  hours: number
  reason: string
  createdAt: number
  updatedAt: number
}

export interface LocalOvertimeInput {
  startAt: number
  endAt: number
  hours: number
  reason: string
}

interface LocalOvertimeDatabase extends DBSchema {
  localOvertime: {
    key: number
    value: LocalOvertimeRecord
    indexes: { 'by-owner': string }
  }
}

const database = openDB<LocalOvertimeDatabase>('jiabandata-local', 1, {
  upgrade(db) {
    const store = db.createObjectStore('localOvertime', {
      keyPath: 'id',
      autoIncrement: true,
    })
    store.createIndex('by-owner', 'ownerKey')
  },
})

export async function listLocalOvertimeRecords(ownerKey: string) {
  const db = await database
  const records = await db.getAllFromIndex('localOvertime', 'by-owner', ownerKey)
  return records.sort((a, b) => b.startAt - a.startAt || b.updatedAt - a.updatedAt)
}

export async function addLocalOvertimeRecord(ownerKey: string, input: LocalOvertimeInput) {
  const db = await database
  const now = Date.now()
  return db.add('localOvertime', {
    ...input,
    ownerKey,
    createdAt: now,
    updatedAt: now,
  })
}

export async function updateLocalOvertimeRecord(
  ownerKey: string,
  id: number,
  input: LocalOvertimeInput,
) {
  const db = await database
  const existing = await db.get('localOvertime', id)
  if (!existing || existing.ownerKey !== ownerKey) {
    throw new Error('本地加班记录不存在')
  }
  await db.put('localOvertime', {
    ...existing,
    ...input,
    id,
    updatedAt: Date.now(),
  })
}

export async function deleteLocalOvertimeRecord(ownerKey: string, id: number) {
  const db = await database
  const existing = await db.get('localOvertime', id)
  if (!existing || existing.ownerKey !== ownerKey) {
    throw new Error('本地加班记录不存在')
  }
  await db.delete('localOvertime', id)
}
