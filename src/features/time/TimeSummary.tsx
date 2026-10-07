import { addDays, startOfMonth } from 'date-fns'
import { Timer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card, cx, Segmented } from '@/components/ui'
import { fmt, fmtDuration, fmtHours, mondayOf, toISO, todayISO } from '@/lib/dates'
import { useData } from '@/lib/store'
import type { FocusEntry } from '@/lib/types'

type Range = 'hoy' | 'semana' | 'mes' | 'total'

function fromDate(r: Range): string {
  const now = new Date()
  if (r === 'hoy') return todayISO()
  if (r === 'semana') return toISO(mondayOf(now))
  if (r === 'mes') return toISO(startOfMonth(now))
  return '0000-00-00'
}

export const sumMinutes = (entries: FocusEntry[]) => entries.reduce((a, f) => a + f.minutes, 0)

export function useWeekMinutes() {
  const focus = useData((d) => d.focus)
  const from = toISO(mondayOf(new Date()))
  return sumMinutes(focus.filter((f) => f.date >= from))
}

export function useSubjectMinutes(subjectId: string) {
  return useData((d) => d.focus.reduce((a, f) => (f.subjectId === subjectId ? a + f.minutes : a), 0))
}

export function TimeSummaryCard() {
  const focus = useData((d) => d.focus)
  const subjects = useData((d) => d.subjects)
  const [range, setRange] = useState<Range>('semana')

  const entries = useMemo(() => {
    const from = fromDate(range)
    return focus.filter((f) => f.date >= from)
  }, [focus, range])
  const total = sumMinutes(entries)

  const bySubject = useMemo(() => {
    const m = new Map<string, number>()
    for (const f of entries) m.set(f.subjectId ?? '', (m.get(f.subjectId ?? '') ?? 0) + f.minutes)
    return [...m.entries()]
      .map(([id, min]) => {
        const s = subjects.find((x) => x.id === id)
        return { id, min, code: s?.code ?? 'Sin asignatura', color: s?.color ?? '#94a3b8' }
      })
      .sort((a, b) => b.min - a.min)
  }, [entries, subjects])

  // Barras lunes–domingo de la semana actual
  const week = useMemo(() => {
    const monday = mondayOf(new Date())
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(monday, i)
      const iso = toISO(d)
      return { iso, label: fmt(d, 'EEEEE'), min: sumMinutes(focus.filter((f) => f.date === iso)) }
    })
  }, [focus])
  const weekMax = Math.max(60, ...week.map((d) => d.min))
  const today = todayISO()

  return (
    <Card>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Timer className="size-4 text-brand-600 dark:text-brand-300" /> Tiempo dedicado
        </h2>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <Segmented
          className="self-start"
          value={range}
          onChange={setRange}
          options={[
            { value: 'hoy', label: 'Hoy' },
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mes' },
            { value: 'total', label: 'Total' },
          ]}
        />
        <div>
          <p className="text-3xl font-bold tabular-nums tracking-tight">{fmtDuration(total)}</p>
          {total >= 60 && <p className="text-xs text-muted">{fmtHours(total)} en total</p>}
        </div>

        {range === 'semana' && (
          <div className="flex h-24 items-end gap-1.5" aria-label="Horas por día de esta semana">
            {week.map((d) => (
              <div key={d.iso} className="flex flex-1 flex-col items-center gap-1" title={`${fmtDuration(d.min)}`}>
                <div className="flex h-16 w-full items-end">
                  <div
                    className={cx('w-full rounded-md', d.iso === today ? 'bg-brand-600' : 'bg-brand-300 dark:bg-brand-500/50')}
                    style={{ height: d.min ? `${Math.max(6, (d.min / weekMax) * 100)}%` : '3px', opacity: d.min ? 1 : 0.35 }}
                  />
                </div>
                <span className={cx('text-[11px] font-medium uppercase', d.iso === today ? 'text-brand-600 dark:text-brand-300' : 'text-muted')}>
                  {d.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {bySubject.length === 0 ? (
          <p className="text-sm text-muted">Aún no hay tiempo registrado en este periodo. Usa ▶️ en una tarea o añade tiempo desde la tarea.</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {bySubject.map((s) => (
              <div key={s.id} className="flex items-center gap-3">
                <span className="w-16 shrink-0 truncate text-xs font-semibold" style={{ color: s.color }}>
                  {s.code}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full" style={{ width: `${(s.min / bySubject[0].min) * 100}%`, background: s.color }} />
                </div>
                <span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted">{fmtDuration(s.min)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}
