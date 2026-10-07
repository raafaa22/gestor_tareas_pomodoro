import { deleteEvent, gcalConfigured, hasValidToken, onToken, upsertEvent } from '@/features/gcal/gcal'
import { newId } from './id'
import { getRepo } from './repo'
import { fire, useData } from './store'
import { toast } from './toast'
import { todayISO } from './dates'
import type { FocusEntry, Session, Settings, Slot, Subject, Task } from './types'

const repo = () => getRepo()

// ─── Tareas ────────────────────────────────────────────────────────────────

const CAL_FIELDS: (keyof Task)[] = ['title', 'dueDate', 'dueTime', 'notes', 'done', 'subjectId', 'approxDate']

function wantsCalendar(t: Task): boolean {
  if (!gcalConfigured) return false
  return Boolean(t.gcalEventId) || Boolean(t.dueDate)
}

/** La tarea tiene algo que enviar a Google Calendar. */
export function needsCalendar(t: Task): boolean {
  if (!gcalConfigured) return false
  if (t.gcalDirty) return true
  return Boolean(t.dueDate) && !t.gcalEventId && !t.done
}

export function newTask(partial: Partial<Task> = {}): Task {
  return {
    id: newId('t'),
    subjectId: null,
    title: '',
    done: false,
    focusMinutes: 0,
    dueDate: null,
    dueTime: null,
    createdAt: Date.now(),
    ...partial,
  }
}

export function saveTask(task: Task) {
  const prev = useData.getState().tasks.find((t) => t.id === task.id)
  const calChanged = !prev || CAL_FIELDS.some((k) => prev[k] !== task[k])
  const next = { ...task, gcalDirty: task.gcalDirty || (calChanged && wantsCalendar(task)) }
  fire(repo().put('tasks', next))
  // Se envía al momento; si el permiso de Google ha caducado se pide de nuevo (estamos dentro de un clic).
  if (next.gcalDirty) void syncTask(next)
}

export function patchTask(id: string, patch: Partial<Task>) {
  const prev = useData.getState().tasks.find((t) => t.id === id)
  if (!prev) return
  saveTask({ ...prev, ...patch })
}

export function toggleDone(task: Task) {
  patchTask(task.id, { done: !task.done, doneAt: task.done ? null : Date.now() })
  if (!task.done) toast.success('Tarea completada', { label: 'Deshacer', run: () => patchTask(task.id, { done: false, doneAt: null }) })
}

export function deleteTask(task: Task) {
  fire(repo().remove('tasks', task.id))
  if (task.gcalEventId) {
    deleteEvent(task.gcalEventId).catch(() => toast.error('No se pudo borrar el evento de Google Calendar'))
  }
  toast.info('Tarea eliminada', {
    label: 'Deshacer',
    run: () => saveTask({ ...task, gcalEventId: null, gcalDirty: wantsCalendar({ ...task, gcalEventId: null }) }),
  })
}

/** Registra tiempo dedicado (y lo suma al total de la tarea, si hay). */
export function creditFocus(taskId: string | null, minutes: number, source: FocusEntry['source'] = 'pomodoro') {
  minutes = Math.round(minutes)
  if (minutes <= 0) return
  const t = taskId ? useData.getState().tasks.find((x) => x.id === taskId) : undefined
  const entry: FocusEntry = {
    id: newId('f'),
    taskId: t?.id ?? null,
    subjectId: t?.subjectId ?? null,
    date: todayISO(),
    minutes,
    source,
    at: Date.now(),
  }
  fire(repo().put('focus', entry))
  if (t) fire(repo().patch('tasks', t.id, { focusMinutes: (t.focusMinutes || 0) + minutes }))
}

// ─── Google Calendar ───────────────────────────────────────────────────────

// Una sola sincronización a la vez por tarea (evita eventos duplicados); si llega
// otro cambio mientras tanto, se repite con la versión más reciente.
const inflight = new Map<string, Promise<boolean>>()
const latest = new Map<string, Task>()

export function syncTask(task: Task): Promise<boolean> {
  latest.set(task.id, task)
  const running = inflight.get(task.id)
  if (running) return running
  const p = (async () => {
    let ok = false
    let eventId: string | null | undefined // id conocido tras la primera vuelta
    while (latest.has(task.id)) {
      const t = latest.get(task.id)!
      latest.delete(task.id)
      const res = await syncOnce(eventId === undefined ? t : { ...t, gcalEventId: eventId })
      ok = res !== false
      if (!ok) break
      eventId = res as string | null
    }
    return ok
  })().finally(() => inflight.delete(task.id))
  inflight.set(task.id, p)
  return p
}

/** Devuelve el id del evento (null si se ha quitado) o false si falla. */
async function syncOnce(task: Task): Promise<string | null | false> {
  const { subjects, settings } = useData.getState()
  try {
    if (!task.dueDate) {
      if (task.gcalEventId) await deleteEvent(task.gcalEventId)
      fire(repo().patch('tasks', task.id, { gcalEventId: null, gcalDirty: false }))
      return null
    }
    const { id: eventId, created } = await upsertEvent(task, subjects.find((s) => s.id === task.subjectId), settings)
    fire(repo().patch('tasks', task.id, { gcalEventId: eventId, gcalDirty: false }))
    if (created) toast.success(`Añadida a Google Calendar: ${task.title}`)
    return eventId
  } catch (e) {
    console.error(e)
    if (!hasValidToken()) toast.info('No se pudo conectar con Google Calendar: la tarea queda pendiente de enviar')
    else toast.error(`Google Calendar: ${(e as Error).message}`)
    return false
  }
}

/** Envía a Calendar todas las tareas pendientes (puede abrir la ventana de Google si el permiso caducó). */
export async function syncPending(): Promise<void> {
  const pending = useData.getState().tasks.filter((t) => needsCalendar(t))
  for (const t of pending) if (!(await syncTask(t))) break
}

// En cuanto haya un permiso nuevo de Google, se envía lo que estuviera pendiente.
onToken(() => setTimeout(() => void syncPending(), 0))

// ─── Asignaturas ───────────────────────────────────────────────────────────

export function saveSubject(s: Subject) {
  fire(repo().put('subjects', s))
}

export function patchSubject(id: string, patch: Partial<Subject>) {
  fire(repo().patch('subjects', id, patch))
}

export function deleteSubject(s: Subject) {
  const { tasks, sessions } = useData.getState()
  for (const t of tasks.filter((t) => t.subjectId === s.id)) fire(repo().patch('tasks', t.id, { subjectId: null }))
  for (const x of sessions.filter((x) => x.subjectId === s.id)) fire(repo().remove('sessions', x.id))
  fire(repo().remove('subjects', s.id))
}

// ─── Horario ───────────────────────────────────────────────────────────────

export function saveSession(s: Session) {
  fire(repo().put('sessions', s))
}

export function moveSession(id: string, date: string, slot: Slot) {
  fire(repo().patch('sessions', id, { date, slot, modified: true }))
}

export function deleteSession(s: Session) {
  fire(repo().remove('sessions', s.id))
  toast.info('Sesión eliminada', { label: 'Deshacer', run: () => saveSession(s) })
}

// ─── Ajustes ───────────────────────────────────────────────────────────────

export function saveSettings(patch: Partial<Settings>) {
  fire(repo().saveSettings(patch))
}
