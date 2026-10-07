import { daysUntil } from './dates'
import type { Task } from './types'

export type Bucket = 'overdue' | 'today' | 'soon' | 'week' | 'later' | 'nodate'

export const BUCKET_LABEL: Record<Bucket, string> = {
  overdue: 'Vencidas',
  today: 'Hoy',
  soon: 'Próximos 3 días',
  week: 'Esta semana y la siguiente',
  later: 'Más adelante',
  nodate: 'Sin fecha',
}

export const BUCKET_ORDER: Bucket[] = ['overdue', 'today', 'soon', 'week', 'later', 'nodate']

export function bucketOf(t: Task): Bucket {
  if (!t.dueDate) return 'nodate'
  const n = daysUntil(t.dueDate)
  if (n < 0) return 'overdue'
  if (n === 0) return 'today'
  if (n <= 3) return 'soon'
  if (n <= 14) return 'week'
  return 'later'
}

/** Menor = más urgente: días que faltan hasta la fecha límite. */
export function urgencyScore(t: Task): number {
  return t.dueDate ? daysUntil(t.dueDate) : 1000
}

export function sortByUrgency(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const d = urgencyScore(a) - urgencyScore(b)
    if (d !== 0) return d
    return (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') || a.createdAt - b.createdAt
  })
}
