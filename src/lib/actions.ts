import { deleteEvent, gcalConfigured, hasValidToken, upsertEvent } from '@/features/gcal/gcal'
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
  return Boolean(t.gcalEventId) || (Boolean(t.dueDate) && useData.getState().settings.autoCalendar)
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
  if (next.gcalDirty && hasValidToken()) void syncTask(next)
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

export async function syncTask(task: Task): Promise<boolean> {
  const { subjects, settings } = useData.getState()
  try {
    if (!task.dueDate) {
      if (task.gcalEventId) await deleteEvent(task.gcalEventId)
      await repo().patch('tasks', task.id, { gcalEventId: null, gcalDirty: false })
      return true
    }
    const eventId = await upsertEvent(task, subjects.find((s) => s.id === task.subjectId), settings)
    await repo().patch('tasks', task.id, { gcalEventId: eventId, gcalDirty: false })
    return true
  } catch (e) {
    console.error(e)
    toast.error(`Google Calendar: ${(e as Error).message}`)
    return false
  }
}

/** Sincroniza todas las tareas con cambios pendientes (llamar desde un clic: puede abrir la ventana de Google). */
export async function syncPending(): Promise<void> {
  const pending = useData.getState().tasks.filter((t) => t.gcalDirty)
  let ok = 0
  for (const t of pending) if (await syncTask(t)) ok++
  if (ok) toast.success(`${ok} tarea${ok === 1 ? '' : 's'} sincronizada${ok === 1 ? '' : 's'} con Calendar`)
}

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
