import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { cloudEnabled } from './env'
import { getDb } from './firebase'
import type { Settings } from './types'

export type CollName = 'subjects' | 'tasks' | 'sessions' | 'focus'
/** Revisiones de los datos iniciales (horario, asignaturas) que se aplican una sola vez. */
export type RevKey = 'scheduleRev' | 'subjectsRev'
type WithId = { id: string }
type Unsub = () => void

export interface Repo {
  kind: 'cloud' | 'local'
  watch<T extends WithId>(coll: CollName, cb: (items: T[]) => void, onError: (e: Error) => void): Unsub
  watchSettings(cb: (s: Partial<Settings> | null) => void): Unsub
  put<T extends WithId>(coll: CollName, item: T): Promise<void>
  patch(coll: CollName, id: string, patch: Record<string, unknown>): Promise<void>
  remove(coll: CollName, id: string): Promise<void>
  putMany<T extends WithId>(coll: CollName, items: T[]): Promise<void>
  saveSettings(patch: Partial<Settings>): Promise<void>
  /** null = no se puede saber (sin conexión). */
  isSeeded(): Promise<boolean | null>
  markSeeded(revs: Record<RevKey, number>): Promise<void>
  removeMany(coll: CollName, ids: string[]): Promise<void>
  /** Revisión de datos aplicada (1 si no consta). null = no se puede saber (sin conexión). */
  getRev(key: RevKey): Promise<number | null>
  setRev(key: RevKey, rev: number): Promise<void>
}

// ─── Firestore ──────────────────────────────────────────────────────────────
// Todo vive bajo spaces/main (ver firestore.rules).

const ROOT = 'spaces/main'

function cloudRepo(): Repo {
  const db = getDb()
  const col = (c: CollName) => collection(db, `${ROOT}/${c}`)
  const ref = (c: CollName, id: string) => doc(db, `${ROOT}/${c}/${id}`)
  const settingsRef = () => doc(db, `${ROOT}/meta/settings`)
  const seedRef = () => doc(db, `${ROOT}/meta/seed`)

  return {
    kind: 'cloud',
    watch(coll, cb, onError) {
      return onSnapshot(
        col(coll),
        (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as never)),
        onError,
      )
    },
    watchSettings(cb) {
      return onSnapshot(settingsRef(), (s) => cb(s.exists() ? (s.data() as Partial<Settings>) : null))
    },
    put(coll, item) {
      const { id, ...data } = item
      return setDoc(ref(coll, id), data)
    },
    patch(coll, id, patch) {
      return updateDoc(ref(coll, id), patch)
    },
    remove(coll, id) {
      return deleteDoc(ref(coll, id))
    },
    async putMany(coll, items) {
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db)
        for (const { id, ...data } of items.slice(i, i + 400)) batch.set(ref(coll, id), data)
        await batch.commit()
      }
    },
    saveSettings(patch) {
      return setDoc(settingsRef(), patch, { merge: true })
    },
    async isSeeded() {
      try {
        return (await getDocFromServer(seedRef())).exists()
      } catch {
        return null
      }
    },
    markSeeded(revs) {
      return setDoc(seedRef(), { at: Date.now(), ...revs })
    },
    async removeMany(coll, ids) {
      for (let i = 0; i < ids.length; i += 400) {
        const batch = writeBatch(db)
        for (const id of ids.slice(i, i + 400)) batch.delete(ref(coll, id))
        await batch.commit()
      }
    },
    async getRev(key) {
      try {
        const snap = await getDocFromServer(seedRef())
        return snap.exists() ? ((snap.data()[key] as number | undefined) ?? 1) : null
      } catch {
        return null
      }
    },
    setRev(key, rev) {
      return setDoc(seedRef(), { [key]: rev }, { merge: true })
    },
  }
}

// ─── Modo local (localStorage) ──────────────────────────────────────────────

const LS = 'mt:'

function localRepo(): Repo {
  const listeners = new Map<string, Set<() => void>>()
  const read = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(LS + key)
      return raw ? (JSON.parse(raw) as T) : fallback
    } catch {
      return fallback
    }
  }
  const write = (key: string, value: unknown) => {
    localStorage.setItem(LS + key, JSON.stringify(value))
    listeners.get(key)?.forEach((l) => l())
  }
  const on = (key: string, l: () => void): Unsub => {
    if (!listeners.has(key)) listeners.set(key, new Set())
    listeners.get(key)!.add(l)
    const onStorage = (e: StorageEvent) => e.key === LS + key && l()
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.get(key)!.delete(l)
      window.removeEventListener('storage', onStorage)
    }
  }
  const map = (c: CollName) => read<Record<string, WithId>>(c, {})

  return {
    kind: 'local',
    watch(coll, cb) {
      const emit = () => cb(Object.values(map(coll)) as never)
      queueMicrotask(emit)
      return on(coll, emit)
    },
    watchSettings(cb) {
      const emit = () => cb(read<Partial<Settings> | null>('settings', null))
      queueMicrotask(emit)
      return on('settings', emit)
    },
    async put(coll, item) {
      write(coll, { ...map(coll), [item.id]: item })
    },
    async patch(coll, id, patch) {
      const m = map(coll)
      if (m[id]) write(coll, { ...m, [id]: { ...m[id], ...patch } })
    },
    async remove(coll, id) {
      const m = map(coll)
      delete m[id]
      write(coll, m)
    },
    async putMany(coll, items) {
      const m = map(coll)
      for (const it of items) m[it.id] = it
      write(coll, m)
    },
    async saveSettings(patch) {
      write('settings', { ...read('settings', {}), ...patch })
    },
    async isSeeded() {
      return read('seeded', false)
    },
    async markSeeded(revs) {
      write('seeded', true)
      for (const [k, v] of Object.entries(revs)) write(k, v)
    },
    async removeMany(coll, ids) {
      const m = map(coll)
      for (const id of ids) delete m[id]
      write(coll, m)
    },
    async getRev(key) {
      return read('seeded', false) ? read(key, 1) : null
    },
    async setRev(key, rev) {
      write(key, rev)
    },
  }
}

let repo: Repo | null = null
export function getRepo(): Repo {
  if (!repo) repo = cloudEnabled ? cloudRepo() : localRepo()
  return repo
}
