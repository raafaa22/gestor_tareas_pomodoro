import { addDays, format, parseISO } from 'date-fns'
import { create } from 'zustand'
import { toast } from '@/lib/toast'
import {
  createEvent,
  deleteEvent,
  gcalConfigured,
  hasValidToken,
  listEvents,
  moveEvent,
  updateEvent,
  type EventInput,
  type GEvent,
} from './gcal'

type Status = 'idle' | 'loading' | 'ready' | 'needs-auth' | 'error'

interface EventsState {
  events: GEvent[]
  status: Status
  error?: string
  range: { from: Date; to: Date } | null
  load: (from: Date, to: Date, interactive?: boolean) => Promise<void>
  reload: () => Promise<void>
  move: (ev: GEvent, toDate: string) => Promise<void>
  save: (id: string | null, input: EventInput) => Promise<boolean>
  remove: (ev: GEvent) => Promise<void>
}

export const useGEvents = create<EventsState>((set, get) => ({
  events: [],
  status: 'idle',
  range: null,

  load: async (from, to, interactive = false) => {
    set({ range: { from, to } })
    if (!gcalConfigured) return
    if (!interactive && !hasValidToken()) return set({ status: 'needs-auth' })
    set({ status: 'loading', error: undefined })
    try {
      const events = await listEvents(from, to)
      // Ignora respuestas de un rango que ya no es el actual
      if (get().range?.from === from) set({ events, status: 'ready' })
    } catch (e) {
      set({ status: hasValidToken() ? 'error' : 'needs-auth', error: (e as Error).message })
    }
  },

  reload: async () => {
    const r = get().range
    if (r && hasValidToken()) await get().load(r.from, r.to)
  },

  move: async (ev, toDate) => {
    const prev = get().events
    const shift = (iso: string, days: number) =>
      ev.allDay ? format(addDays(parseISO(iso), days), 'yyyy-MM-dd') : addDays(new Date(iso), days).toISOString()
    const delta = Math.round((parseISO(toDate).getTime() - parseISO(eventDays(ev)[0]).getTime()) / 86400_000)
    set({ events: prev.map((e) => (e.id === ev.id ? { ...e, start: shift(e.start, delta), end: shift(e.end, delta) } : e)) })
    try {
      await moveEvent(ev, toDate)
      void get().reload()
    } catch (e) {
      set({ events: prev })
      toast.error(`No se pudo mover el evento: ${(e as Error).message}`)
    }
  },

  save: async (id, input) => {
    try {
      if (id) await updateEvent(id, input)
      else await createEvent(input)
      await get().reload()
      toast.success(id ? 'Evento actualizado' : 'Evento creado en Google Calendar')
      return true
    } catch (e) {
      toast.error(`Google Calendar: ${(e as Error).message}`)
      return false
    }
  },

  remove: async (ev) => {
    const prev = get().events
    set({ events: prev.filter((e) => e.id !== ev.id) })
    try {
      await deleteEvent(ev.id)
      toast.info('Evento eliminado de Google Calendar')
    } catch (e) {
      set({ events: prev })
      toast.error(`No se pudo eliminar: ${(e as Error).message}`)
    }
  },
}))

/** Días (YYYY-MM-DD, hora local) que ocupa un evento. */
export function eventDays(ev: GEvent): string[] {
  let start: Date
  let endExclusive: Date
  if (ev.allDay) {
    start = parseISO(ev.start)
    endExclusive = parseISO(ev.end || ev.start)
  } else {
    start = new Date(ev.start)
    const end = new Date(ev.end || ev.start)
    // Un evento que acaba a las 00:00 no ocupa el día siguiente
    endExclusive = end.getHours() === 0 && end.getMinutes() === 0 && end > start ? end : addDays(new Date(end.toDateString()), 1)
    start = new Date(start.toDateString())
  }
  const out: string[] = []
  for (let d = start; d < endExclusive && out.length < 62; d = addDays(d, 1)) out.push(format(d, 'yyyy-MM-dd'))
  return out.length ? out : [format(start, 'yyyy-MM-dd')]
}

export const eventTime = (ev: GEvent) => (ev.allDay ? '' : format(new Date(ev.start), 'HH:mm'))
