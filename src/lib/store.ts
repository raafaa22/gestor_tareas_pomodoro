import { create } from 'zustand'
import { buildSeedSessions, buildSeedTasks, SCHEDULE_REV, SCHEDULE_REV_RANGE } from '@/data/seed/sessions'
import { seedSubjects, SUBJECTS_REV } from '@/data/seed/subjects'
import { getRepo } from './repo'
import { toast } from './toast'
import { DEFAULT_SETTINGS, type FocusEntry, type Session, type Settings, type Subject, type Task } from './types'

interface DataState {
  subjects: Subject[]
  tasks: Task[]
  sessions: Session[]
  focus: FocusEntry[]
  settings: Settings
  loaded: { subjects: boolean; tasks: boolean; sessions: boolean; focus: boolean }
}

export const useData = create<DataState>(() => ({
  subjects: [],
  tasks: [],
  sessions: [],
  focus: [],
  settings: DEFAULT_SETTINGS,
  loaded: { subjects: false, tasks: false, sessions: false, focus: false },
}))

export const useReady = () => useData((s) => s.loaded.subjects && s.loaded.tasks && s.loaded.sessions && s.loaded.focus)

const onError = (e: Error) => {
  console.error(e)
  toast.error(`Error de sincronización: ${e.message}`)
}

export function startSync(): () => void {
  const repo = getRepo()
  const setLoaded = (k: keyof DataState['loaded']) =>
    useData.setState((s) => ({ loaded: { ...s.loaded, [k]: true } }))

  const unsubs = [
    repo.watch<Subject>(
      'subjects',
      (items) => {
        useData.setState({ subjects: items.sort((a, b) => a.order - b.order) })
        setLoaded('subjects')
      },
      onError,
    ),
    repo.watch<Task>(
      'tasks',
      (items) => {
        useData.setState({ tasks: items })
        setLoaded('tasks')
      },
      onError,
    ),
    repo.watch<Session>(
      'sessions',
      (items) => {
        useData.setState({ sessions: items })
        setLoaded('sessions')
      },
      onError,
    ),
    repo.watch<FocusEntry>(
      'focus',
      (items) => {
        useData.setState({ focus: items })
        setLoaded('focus')
      },
      onError,
    ),
    repo.watchSettings((s) => useData.setState({ settings: { ...DEFAULT_SETTINGS, ...(s ?? {}) } })),
  ]
  void seedIfNeeded()
  return () => unsubs.forEach((u) => u())
}

let seeding: Promise<void> | null = null

/** Carga inicial de asignaturas, horario e hitos del TFM (solo la primera vez). */
function seedIfNeeded() {
  seeding ??= doSeed().then(migrateSchedule).then(migrateSubjects)
  return seeding
}

async function doSeed() {
  const repo = getRepo()
  const seeded = await repo.isSeeded()
  if (seeded !== false) return
  try {
    await repo.putMany('subjects', seedSubjects)
    await repo.putMany('sessions', buildSeedSessions())
    await repo.putMany('tasks', buildSeedTasks(Date.now()))
    await repo.markSeeded({ scheduleRev: SCHEDULE_REV, subjectsRev: SUBJECTS_REV })
    toast.success('Horario y asignaturas cargados')
  } catch (e) {
    onError(e as Error)
  }
}

/** Espera a que se cumpla una condición sobre el estado. */
function waitFor(cond: (s: DataState) => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (cond(useData.getState())) return resolve()
    const unsub = useData.subscribe((s) => {
      if (cond(s)) {
        unsub()
        resolve()
      }
    })
  })
}

/**
 * Aplica una vez la última revisión del horario oficial: reemplaza las sesiones del rango
 * afectado que vienen del horario original, sin tocar las que se hayan movido o editado a mano.
 */
async function migrateSchedule() {
  const repo = getRepo()
  const rev = await repo.getRev('scheduleRev')
  if (rev === null || rev >= SCHEDULE_REV) return
  await waitFor((s) => s.loaded.sessions)
  const { from, to } = SCHEDULE_REV_RANGE
  const inRange = (d: string) => d >= from && d <= to
  const fresh = buildSeedSessions().filter((s) => inRange(s.date))
  const freshIds = new Set(fresh.map((s) => s.id))
  const current = new Map(useData.getState().sessions.map((s) => [s.id, s]))
  const fromSeed = (id: string) => /^[che]-/.test(id)
  const toRemove = [...current.values()]
    .filter((s) => fromSeed(s.id) && !s.modified && inRange(s.date) && !freshIds.has(s.id))
    .map((s) => s.id)
  const toPut = fresh.filter((s) => !current.get(s.id)?.modified)
  try {
    await repo.removeMany('sessions', toRemove)
    await repo.putMany('sessions', toPut)
    await repo.setRev('scheduleRev', SCHEDULE_REV)
    toast.success('Horario actualizado a la última versión oficial')
  } catch (e) {
    onError(e as Error)
  }
}

/**
 * Aplica una vez los criterios de evaluación nuevos de los datos iniciales, solo en las
 * asignaturas que aún no tienen criterios (no pisa lo que se haya escrito a mano).
 */
async function migrateSubjects() {
  const repo = getRepo()
  const rev = await repo.getRev('subjectsRev')
  if (rev === null || rev >= SUBJECTS_REV) return
  await waitFor((s) => s.loaded.subjects)
  const current = new Map(useData.getState().subjects.map((s) => [s.id, s]))
  let updated = 0
  try {
    for (const seed of seedSubjects) {
      const cur = current.get(seed.id)
      if (!cur) continue
      const patch: Partial<Subject> = {}
      if (!cur.criteria?.length && seed.criteria.length) {
        patch.criteria = seed.criteria
        if (seed.criteriaGroups) patch.criteriaGroups = seed.criteriaGroups
      }
      if (!cur.evalNotes?.trim() && seed.evalNotes) patch.evalNotes = seed.evalNotes
      if (Object.keys(patch).length) {
        await repo.patch('subjects', seed.id, patch)
        updated++
      }
    }
    await repo.setRev('subjectsRev', SUBJECTS_REV)
    if (updated) toast.success(`Criterios de evaluación actualizados (${updated} asignatura${updated === 1 ? '' : 's'})`)
  } catch (e) {
    onError(e as Error)
  }
}

/** Ejecuta una escritura sin bloquear la UI (Firestore la aplica en local al instante). */
export function fire(p: Promise<unknown>) {
  p.catch(onError)
}
