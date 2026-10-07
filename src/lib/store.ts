import { create } from 'zustand'
import { buildSeedSessions, buildSeedTasks } from '@/data/seed/sessions'
import { seedSubjects } from '@/data/seed/subjects'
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
  seeding ??= doSeed()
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
    await repo.markSeeded()
    toast.success('Horario y asignaturas cargados')
  } catch (e) {
    onError(e as Error)
  }
}

/** Ejecuta una escritura sin bloquear la UI (Firestore la aplica en local al instante). */
export function fire(p: Promise<unknown>) {
  p.catch(onError)
}
