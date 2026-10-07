export type ID = string

/** Fecha en formato YYYY-MM-DD (hora local). */
export type ISODate = string

export interface Criterion {
  id: ID
  name: string
  /** Peso en % (o puntos sobre 100). */
  weight: number
  detail?: string
  /** Nombre del grupo/parte al que pertenece (p. ej. "MI"). */
  group?: string
  /** Obligatorio para aprobar. */
  required?: boolean
  /** Nota obtenida sobre 10. */
  grade?: number | null
}

export interface CriteriaGroup {
  name: string
  label?: string
  /** Hay que aprobar esta parte (≥ 50 % de su peso) por separado. */
  mustPass: boolean
}

export interface Subject {
  id: ID
  code: string
  name: string
  color: string
  /** 1 o 2 = cuatrimestre; 0 = otros (TFM, etc.). */
  semester: 0 | 1 | 2
  order: number
  archived?: boolean
  criteria: Criterion[]
  criteriaGroups?: CriteriaGroup[]
  evalNotes?: string
}

export interface Task {
  id: ID
  subjectId: ID | null
  title: string
  notes?: string
  dueDate?: ISODate | null
  /** HH:mm opcional */
  dueTime?: string | null
  /** La fecha es orientativa (p. ej. solo se conoce la semana). */
  approxDate?: boolean
  done: boolean
  doneAt?: number | null
  /** Minutos totales dedicados (suma de sus registros de tiempo). */
  focusMinutes: number
  gcalEventId?: string | null
  /** Hay cambios pendientes de enviar a Google Calendar. */
  gcalDirty?: boolean
  createdAt: number
}

/** Registro de tiempo dedicado (pomodoro o manual). Sirve para los resúmenes por día/semana. */
export interface FocusEntry {
  id: ID
  taskId: ID | null
  subjectId: ID | null
  date: ISODate
  minutes: number
  source: 'pomodoro' | 'manual'
  at: number
}

export type SessionKind = 'class' | 'event' | 'holiday'
export type Slot = 0 | 1 | 'all'

export interface Session {
  id: ID
  date: ISODate
  slot: Slot
  kind: SessionKind
  subjectId?: ID | null
  title?: string
  teacher?: string
  note?: string
  /** Se ha movido o editado respecto al horario original. */
  modified?: boolean
}

export interface Settings {
  focusMin: number
  shortBreakMin: number
  longBreakMin: number
  longEvery: number
  autoStartBreaks: boolean
  /** Sincronizar automáticamente con Google Calendar al crear/editar tareas. */
  autoCalendar: boolean
  /** Días de antelación de los recordatorios de Calendar. */
  reminderDaysBefore: number[]
}

export const DEFAULT_SETTINGS: Settings = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longEvery: 4,
  autoStartBreaks: true,
  autoCalendar: true,
  reminderDaysBefore: [1, 3],
}

export const SLOT_TIMES: Record<0 | 1, { start: string; end: string }> = {
  0: { start: '16:00', end: '18:30' },
  1: { start: '18:30', end: '21:00' },
}
