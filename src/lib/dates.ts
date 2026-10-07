import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'

export const toISO = (d: Date) => format(d, 'yyyy-MM-dd')
export const todayISO = () => toISO(new Date())
export const fromISO = (s: string) => parseISO(s)

export const mondayOf = (d: Date) => startOfWeek(d, { weekStartsOn: 1 })
export const weekDays = (monday: Date, n = 5) => Array.from({ length: n }, (_, i) => addDays(monday, i))

export const daysUntil = (iso: string, from = new Date()) => differenceInCalendarDays(parseISO(iso), from)

export const fmt = (d: Date | string, pattern: string) =>
  format(typeof d === 'string' ? parseISO(d) : d, pattern, { locale: es })

/** "Hoy", "Mañana", "Ayer", "en 3 días", "hace 2 días" o fecha corta. */
export function relativeDay(iso: string): string {
  const n = daysUntil(iso)
  if (n === 0) return 'Hoy'
  if (n === 1) return 'Mañana'
  if (n === -1) return 'Ayer'
  if (n > 1 && n < 7) return fmt(iso, 'EEEE')
  if (n < 0) return `hace ${-n} días`
  return fmt(iso, "d 'de' MMM")
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** 45 → "45 min", 85 → "1 h 25 min", 120 → "2 h". */
export function fmtDuration(min: number): string {
  min = Math.round(min)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Horas con un decimal: 85 → "1,4 h". */
export const fmtHours = (min: number) => `${(min / 60).toLocaleString('es-ES', { maximumFractionDigits: 1 })} h`
