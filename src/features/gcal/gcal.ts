import { addDays, format, parseISO } from 'date-fns'
import { env } from '@/lib/env'
import type { Settings, Subject, Task } from '@/lib/types'

// Google Identity Services (token client) + Calendar REST API, directamente desde el navegador.

const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
const TOKEN_KEY = 'mt:gcal-token'

interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}
interface TokenClient {
  requestAccessToken: (o?: { prompt?: string }) => void
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string
            scope: string
            hint?: string
            callback: (r: TokenResponse) => void
            error_callback?: (e: { type: string; message?: string }) => void
          }) => TokenClient
          revoke: (token: string, cb?: () => void) => void
        }
      }
    }
  }
}

export const gcalConfigured = Boolean(env.googleClientId)

let gisPromise: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      gisPromise = null
      reject(new Error('No se pudo cargar Google Identity Services'))
    }
    document.head.appendChild(s)
  })
  return gisPromise
}

function readToken(): { token: string; exp: number } | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
    return t && t.exp > Date.now() + 60_000 ? t : null
  } catch {
    return null
  }
}

export function hasValidToken(): boolean {
  return readToken() !== null
}

const tokenListeners = new Set<() => void>()
/** Avisa cada vez que se obtiene un token nuevo (p. ej. para enviar lo pendiente). */
export function onToken(cb: () => void): () => void {
  tokenListeners.add(cb)
  return () => tokenListeners.delete(cb)
}

/** Carga GIS por adelantado para que la ventana de Google se abra dentro del clic del usuario. */
export function preloadGis() {
  if (gcalConfigured) loadGis().catch(() => {})
}

/** Pide un token. Si ya se concedió el permiso, Google lo devuelve sin pedir nada más (ventana breve). */
let pendingToken: Promise<string> | null = null

export function getToken(hint?: string): Promise<string> {
  const cached = readToken()
  if (cached) return Promise.resolve(cached.token)
  // Una sola ventana de Google aunque se pida el token varias veces a la vez
  pendingToken ??= requestToken(hint).finally(() => (pendingToken = null))
  return pendingToken
}

async function requestToken(hint?: string): Promise<string> {
  if (!gcalConfigured) throw new Error('Falta VITE_GOOGLE_CLIENT_ID')
  await loadGis()
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: env.googleClientId,
      scope: SCOPE,
      hint: hint || env.calendarHint || undefined,
      callback: (r) => {
        if (r.error || !r.access_token) return reject(new Error(r.error_description || r.error || 'Permiso denegado'))
        localStorage.setItem(
          TOKEN_KEY,
          JSON.stringify({ token: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }),
        )
        resolve(r.access_token)
        tokenListeners.forEach((l) => l())
      },
      error_callback: (e) => reject(new Error(e.message || e.type)),
    })
    client.requestAccessToken({ prompt: '' })
  })
}

export function disconnectCalendar() {
  const t = readToken()
  localStorage.removeItem(TOKEN_KEY)
  if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t.token)
}

class HttpError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}

async function call(method: string, url: string, token: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401) localStorage.removeItem(TOKEN_KEY)
  if (!res.ok) {
    let msg = res.statusText
    try {
      msg = (await res.json()).error?.message || msg
    } catch {
      /* sin cuerpo */
    }
    throw new HttpError(res.status, msg)
  }
  return res.status === 204 ? null : res.json()
}

function buildEvent(task: Task, subject: Subject | undefined, settings: Settings) {
  const prefix = subject ? `[${subject.code}] ` : ''
  const summary = `${task.done ? '✅ ' : ''}${prefix}${task.title}`
  const description = [task.notes, task.approxDate ? 'Fecha orientativa.' : '', 'Creado desde Máster · Tareas']
    .filter(Boolean)
    .join('\n\n')
  const day = parseISO(task.dueDate!)
  const days = [...new Set(settings.reminderDaysBefore)].filter((d) => d >= 0 && d <= 28)

  if (task.dueTime) {
    const [h, m] = task.dueTime.split(':').map(Number)
    const start = new Date(day)
    start.setHours(h, m, 0, 0)
    const end = new Date(start.getTime() + 30 * 60_000)
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const overrides = [{ method: 'popup', minutes: 120 }, ...days.filter((d) => d > 0).map((d) => ({ method: 'popup', minutes: d * 1440 }))]
    return {
      summary,
      description,
      start: { dateTime: format(start, "yyyy-MM-dd'T'HH:mm:ss"), timeZone: tz },
      end: { dateTime: format(end, "yyyy-MM-dd'T'HH:mm:ss"), timeZone: tz },
      colorId: '9',
      reminders: { useDefault: false, overrides: overrides.slice(0, 5) },
      extendedProperties: { private: { taskId: task.id } },
    }
  }
  // Evento de día completo; recordatorios a las 9:00 de N días antes.
  const overrides = days.filter((d) => d > 0).map((d) => ({ method: 'popup', minutes: d * 1440 - 9 * 60 }))
  return {
    summary,
    description,
    start: { date: task.dueDate },
    end: { date: format(addDays(day, 1), 'yyyy-MM-dd') },
    colorId: '9',
    transparency: 'transparent',
    reminders: { useDefault: false, overrides: overrides.slice(0, 5) },
    extendedProperties: { private: { taskId: task.id } },
  }
}

/** Crea o actualiza el evento de la tarea. Devuelve el id del evento. */
/**
 * Id de evento fijo para cada tarea (Google admite ids propios en base32hex: 0-9 y a-v).
 * Así, aunque se intente crear dos veces (recargas, varias pestañas o dispositivos), nunca se duplica.
 */
export function eventIdForTask(taskId: string): string {
  return 'mt' + Array.from(new TextEncoder().encode(taskId), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Crea o actualiza el evento de la tarea. */
export async function upsertEvent(
  task: Task,
  subject: Subject | undefined,
  settings: Settings,
): Promise<{ id: string; created: boolean }> {
  const token = await getToken()
  const body = buildEvent(task, subject, settings)
  // status 'confirmed' restaura el evento si se había borrado
  const patch = (id: string) => call('PATCH', `${API}/${encodeURIComponent(id)}`, token, { ...body, status: 'confirmed' })
  if (task.gcalEventId) {
    try {
      return { id: (await patch(task.gcalEventId)).id, created: false }
    } catch (e) {
      if (!(e instanceof HttpError && (e.status === 404 || e.status === 410))) throw e
    }
  }
  const id = eventIdForTask(task.id)
  try {
    const ev = await call('POST', API, token, { ...body, id })
    return { id: ev.id, created: true }
  } catch (e) {
    // Ya existe (creado antes desde otra pestaña/recarga): se actualiza ese mismo
    if (e instanceof HttpError && e.status === 409) return { id: (await patch(id)).id, created: false }
    throw e
  }
}

export async function deleteEvent(eventId: string): Promise<void> {
  const token = await getToken()
  try {
    await call('DELETE', `${API}/${encodeURIComponent(eventId)}`, token)
  } catch (e) {
    if (!(e instanceof HttpError && (e.status === 404 || e.status === 410))) throw e
  }
}

// ─── Lectura y edición de eventos propios del calendario ───────────────────

export interface GEvent {
  id: string
  title: string
  allDay: boolean
  /** Inicio: YYYY-MM-DD (día completo) o ISO con hora. */
  start: string
  /** Fin exclusivo: YYYY-MM-DD (día completo) o ISO con hora. */
  end: string
  location?: string
  description?: string
  htmlLink?: string
  recurring: boolean
}

interface RawEvent {
  id: string
  status?: string
  summary?: string
  location?: string
  description?: string
  htmlLink?: string
  recurringEventId?: string
  start?: { date?: string; dateTime?: string }
  end?: { date?: string; dateTime?: string }
  extendedProperties?: { private?: { taskId?: string } }
}

/** Eventos del calendario principal entre dos fechas (excluye los creados por la app para tareas). */
export async function listEvents(timeMin: Date, timeMax: Date): Promise<GEvent[]> {
  const token = await getToken()
  const out: GEvent[] = []
  let pageToken: string | undefined
  do {
    const q = new URLSearchParams({
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '2500',
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
    })
    if (pageToken) q.set('pageToken', pageToken)
    const res = await call('GET', `${API}?${q}`, token)
    for (const e of (res.items ?? []) as RawEvent[]) {
      if (e.status === 'cancelled' || e.extendedProperties?.private?.taskId) continue
      const allDay = Boolean(e.start?.date)
      out.push({
        id: e.id,
        title: e.summary || '(Sin título)',
        allDay,
        start: (allDay ? e.start?.date : e.start?.dateTime) ?? '',
        end: (allDay ? e.end?.date : e.end?.dateTime) ?? '',
        location: e.location,
        description: e.description,
        htmlLink: e.htmlLink,
        recurring: Boolean(e.recurringEventId),
      })
    }
    pageToken = res.nextPageToken
  } while (pageToken)
  return out
}

export interface EventInput {
  title: string
  allDay: boolean
  /** YYYY-MM-DD */
  date: string
  /** YYYY-MM-DD (solo día completo, inclusive) */
  endDate?: string
  /** HH:mm (con hora) */
  startTime?: string
  endTime?: string
  location?: string
  description?: string
}

function eventBody(e: EventInput) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (e.allDay) {
    const last = e.endDate && e.endDate >= e.date ? e.endDate : e.date
    return {
      summary: e.title,
      location: e.location ?? '',
      description: e.description ?? '',
      start: { date: e.date, dateTime: null },
      end: { date: format(addDays(parseISO(last), 1), 'yyyy-MM-dd'), dateTime: null },
    }
  }
  const st = e.startTime || '09:00'
  let en = e.endTime || st
  if (en <= st) {
    const [h, m] = st.split(':').map(Number)
    en = `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }
  return {
    summary: e.title,
    location: e.location ?? '',
    description: e.description ?? '',
    start: { dateTime: `${e.date}T${st}:00`, timeZone: tz, date: null },
    end: { dateTime: `${e.date}T${en}:00`, timeZone: tz, date: null },
  }
}

export async function createEvent(e: EventInput): Promise<void> {
  const token = await getToken()
  await call('POST', API, token, eventBody(e))
}

export async function updateEvent(id: string, e: EventInput): Promise<void> {
  const token = await getToken()
  await call('PATCH', `${API}/${encodeURIComponent(id)}`, token, eventBody(e))
}

/** Mueve un evento a otro día conservando hora y duración. */
export async function moveEvent(ev: GEvent, toDate: string): Promise<void> {
  const token = await getToken()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  let body
  if (ev.allDay) {
    const span = Math.max(1, Math.round((parseISO(ev.end).getTime() - parseISO(ev.start).getTime()) / 86400_000))
    body = {
      start: { date: toDate, dateTime: null },
      end: { date: format(addDays(parseISO(toDate), span), 'yyyy-MM-dd'), dateTime: null },
    }
  } else {
    const s = new Date(ev.start)
    const dur = new Date(ev.end).getTime() - s.getTime()
    const ns = parseISO(toDate)
    ns.setHours(s.getHours(), s.getMinutes(), 0, 0)
    const ne = new Date(ns.getTime() + dur)
    body = {
      start: { dateTime: format(ns, "yyyy-MM-dd'T'HH:mm:ss"), timeZone: tz, date: null },
      end: { dateTime: format(ne, "yyyy-MM-dd'T'HH:mm:ss"), timeZone: tz, date: null },
    }
  }
  await call('PATCH', `${API}/${encodeURIComponent(ev.id)}`, token, body)
}
