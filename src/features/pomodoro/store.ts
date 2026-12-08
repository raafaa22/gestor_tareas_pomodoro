import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { creditFocus } from '@/lib/actions'
import { todayISO } from '@/lib/dates'
import { useData } from '@/lib/store'
import { ensureNotificationPermission, notify } from './notify'

export type Phase = 'focus' | 'short' | 'long'
export type Status = 'idle' | 'running' | 'paused'

interface PomoState {
  taskId: string | null
  phase: Phase
  status: Status
  /** Momento en que termina la fase (si está en marcha). */
  endsAt: number | null
  /** Tiempo restante cuando está pausado o parado. */
  remainingMs: number
  /** Inicio del tramo actual en marcha (para contar minutos de foco). */
  runStartedAt: number | null
  /** Minutos de foco acumulados en tramos anteriores de esta fase. */
  focusAccMs: number
  /** Pomodoros completados en el ciclo actual (hasta el descanso largo). Se reinicia cada día. */
  completedFocus: number
  /** Día (YYYY-MM-DD) al que corresponde completedFocus. */
  cycleDay: string
  start: (taskId?: string | null) => void
  pause: () => void
  resume: () => void
  stop: () => void
  skip: () => void
  complete: () => void
  /** Pone a cero el contador de pomodoros del ciclo. */
  resetCycle: () => void
  /** Para el pomodoro abonando el tiempo hecho y suelta la tarea (al completarla). */
  finishTask: () => void
}

/** Pomodoros del ciclo contando solo los de hoy (el contador se reinicia solo cada día). */
export const cycleCount = (s: Pick<PomoState, 'completedFocus' | 'cycleDay'>) =>
  s.cycleDay === todayISO() ? s.completedFocus : 0

const settings = () => useData.getState().settings
export const durationOf = (p: Phase) =>
  (p === 'focus' ? settings().focusMin : p === 'short' ? settings().shortBreakMin : settings().longBreakMin) * 60_000

export const PHASE_LABEL: Record<Phase, string> = { focus: 'Foco', short: 'Descanso', long: 'Descanso largo' }

/** Evita contar dos veces si hay varias pestañas abiertas. */
function claim(key: string): boolean {
  const k = `mt:pomo-claim:${key}`
  if (localStorage.getItem(k)) return false
  localStorage.setItem(k, '1')
  setTimeout(() => localStorage.removeItem(k), 60 * 60_000)
  return true
}

export const usePomodoro = create<PomoState>()(
  persist(
    (set, get) => {
      /** Abona los minutos de foco transcurridos (sin contar pomodoro completo). */
      const creditPartial = () => {
        const s = get()
        if (s.phase !== 'focus' || s.status === 'idle') return
        const ms = s.focusAccMs + (s.status === 'running' && s.runStartedAt ? Date.now() - s.runStartedAt : 0)
        const min = Math.round(ms / 60_000)
        if (min >= 1) creditFocus(s.taskId, min)
      }

      return {
        taskId: null,
        phase: 'focus',
        status: 'idle',
        endsAt: null,
        remainingMs: 25 * 60_000,
        runStartedAt: null,
        focusAccMs: 0,
        completedFocus: 0,
        cycleDay: todayISO(),

        start: (taskId) => {
          void ensureNotificationPermission()
          creditPartial()
          const now = Date.now()
          const d = durationOf('focus')
          set({
            taskId: taskId === undefined ? get().taskId : taskId,
            phase: 'focus',
            status: 'running',
            endsAt: now + d,
            remainingMs: d,
            runStartedAt: now,
            focusAccMs: 0,
          })
        },
        pause: () => {
          const s = get()
          if (s.status !== 'running' || !s.endsAt) return
          const now = Date.now()
          set({
            status: 'paused',
            remainingMs: Math.max(0, s.endsAt - now),
            endsAt: null,
            focusAccMs: s.focusAccMs + (s.runStartedAt ? now - s.runStartedAt : 0),
            runStartedAt: null,
          })
        },
        resume: () => {
          const s = get()
          if (s.status === 'running') return
          void ensureNotificationPermission()
          const now = Date.now()
          const remaining = s.status === 'idle' ? durationOf(s.phase) : s.remainingMs
          set({ status: 'running', endsAt: now + remaining, remainingMs: remaining, runStartedAt: now })
        },
        stop: () => {
          creditPartial()
          set({
            phase: 'focus',
            status: 'idle',
            endsAt: null,
            remainingMs: durationOf('focus'),
            runStartedAt: null,
            focusAccMs: 0,
          })
        },
        skip: () => {
          const s = get()
          if (s.phase === 'focus') {
            creditPartial()
            const next: Phase = (cycleCount(s) + 1) % settings().longEvery === 0 ? 'long' : 'short'
            set({ phase: next, status: 'idle', endsAt: null, remainingMs: durationOf(next), runStartedAt: null, focusAccMs: 0 })
          } else {
            set({ phase: 'focus', status: 'idle', endsAt: null, remainingMs: durationOf('focus'), runStartedAt: null, focusAccMs: 0 })
          }
        },
        resetCycle: () => set({ completedFocus: 0, cycleDay: todayISO() }),
        finishTask: () => {
          creditPartial()
          set({
            taskId: null,
            phase: 'focus',
            status: 'idle',
            endsAt: null,
            remainingMs: durationOf('focus'),
            runStartedAt: null,
            focusAccMs: 0,
          })
        },
        complete: () => {
          const s = get()
          if (s.status !== 'running' || !s.endsAt) return
          const key = String(s.endsAt)
          if (s.phase === 'focus') {
            const done = cycleCount(s) + 1
            const next: Phase = done % settings().longEvery === 0 ? 'long' : 'short'
            const auto = settings().autoStartBreaks
            const now = Date.now()
            if (claim(key)) {
              creditFocus(s.taskId, settings().focusMin)
              void notify('¡Pomodoro completado! 🎉', `Toca ${PHASE_LABEL[next].toLowerCase()} de ${durationOf(next) / 60_000} min.`)
            }
            set({
              completedFocus: done,
              cycleDay: todayISO(),
              phase: next,
              status: auto ? 'running' : 'idle',
              endsAt: auto ? now + durationOf(next) : null,
              remainingMs: durationOf(next),
              runStartedAt: auto ? now : null,
              focusAccMs: 0,
            })
          } else {
            if (claim(key)) void notify('Descanso terminado', '¿Otro pomodoro? Pulsa play cuando estés listo.')
            set({ phase: 'focus', status: 'idle', endsAt: null, remainingMs: durationOf('focus'), runStartedAt: null, focusAccMs: 0 })
          }
        },
      }
    },
    {
      name: 'mt:pomodoro',
      partialize: ({ taskId, phase, status, endsAt, remainingMs, runStartedAt, focusAccMs, completedFocus, cycleDay }) => ({
        taskId,
        phase,
        status,
        endsAt,
        remainingMs,
        runStartedAt,
        focusAccMs,
        completedFocus,
        cycleDay,
      }),
    },
  ),
)

/** Tiempo restante en ms en este instante. */
export function remainingNow(s: Pick<PomoState, 'status' | 'endsAt' | 'remainingMs' | 'phase'>, now = Date.now()): number {
  if (s.status === 'running' && s.endsAt) return Math.max(0, s.endsAt - now)
  if (s.status === 'idle') return durationOf(s.phase)
  return s.remainingMs
}

export function formatMs(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
