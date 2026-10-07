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

/** Pide un token. Si ya se concedió el permiso, Google lo devuelve sin pedir nada más (ventana breve). */
export async function getToken(hint?: string): Promise<string> {
  const cached = readToken()
  if (cached) return cached.token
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
export async function upsertEvent(task: Task, subject: Subject | undefined, settings: Settings): Promise<string> {
  const token = await getToken()
  const body = buildEvent(task, subject, settings)
  if (task.gcalEventId) {
    try {
      const ev = await call('PATCH', `${API}/${encodeURIComponent(task.gcalEventId)}`, token, body)
      return ev.id
    } catch (e) {
      if (!(e instanceof HttpError && (e.status === 404 || e.status === 410))) throw e
    }
  }
  const ev = await call('POST', API, token, body)
  return ev.id
}

export async function deleteEvent(eventId: string): Promise<void> {
  const token = await getToken()
  try {
    await call('DELETE', `${API}/${encodeURIComponent(eventId)}`, token)
  } catch (e) {
    if (!(e instanceof HttpError && (e.status === 404 || e.status === 410))) throw e
  }
}
