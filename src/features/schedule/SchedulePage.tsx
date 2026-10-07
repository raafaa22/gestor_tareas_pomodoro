import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { addWeeks, isSameDay } from 'date-fns'
import { ChevronLeft, ChevronRight, GripVertical, Plus } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Card, cx, IconButton, Input, PageHeader, tint } from '@/components/ui'
import { moveSession } from '@/lib/actions'
import { capitalize, fmt, fromISO, mondayOf, toISO, todayISO, weekDays } from '@/lib/dates'
import { useData } from '@/lib/store'
import { SLOT_TIMES, type Session, type Slot, type Subject } from '@/lib/types'
import { newSession, SessionEditor } from './SessionEditor'

function useIsDesktop() {
  const q = '(min-width: 768px)'
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

const SLOTS: Slot[] = ['all', 0, 1]
const cellId = (date: string, slot: Slot) => `${date}|${slot}`

export default function SchedulePage() {
  const [params, setParams] = useSearchParams()
  const monday = useMemo(() => mondayOf(params.get('semana') ? fromISO(params.get('semana')!) : new Date()), [params])
  const days = weekDays(monday)
  const sessions = useData((d) => d.sessions)
  const subjects = useData((d) => d.subjects)
  const desktop = useIsDesktop()
  const [editing, setEditing] = useState<{ s: Session; isNew?: boolean } | null>(null)
  const [dragging, setDragging] = useState<Session | null>(null)

  const go = (d: Date) => setParams({ semana: toISO(mondayOf(d)) }, { replace: true })

  const byCell = useMemo(() => {
    const m = new Map<string, Session[]>()
    const from = toISO(days[0])
    const to = toISO(days[4])
    for (const s of sessions) {
      if (s.date < from || s.date > to) continue
      const k = cellId(s.date, s.slot)
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(s)
    }
    return m
  }, [sessions, days])

  const weekCount = [...byCell.values()].flat().filter((s) => s.kind === 'class').length

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  )

  const onDragStart = (e: DragStartEvent) => setDragging(sessions.find((s) => s.id === e.active.id) ?? null)
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null)
    if (!e.over) return
    const [date, slotRaw] = String(e.over.id).split('|')
    const slot: Slot = slotRaw === 'all' ? 'all' : (Number(slotRaw) as 0 | 1)
    const s = sessions.find((x) => x.id === e.active.id)
    if (s && (s.date !== date || s.slot !== slot)) moveSession(s.id, date, slot)
  }

  const subjectOf = (s: Session) => subjects.find((x) => x.id === s.subjectId)
  const open = (s: Session) => setEditing({ s })
  const add = (date: string, slot: Slot) => setEditing({ s: newSession(date, slot), isNew: true })

  const range = `${fmt(days[0], 'd MMM')} – ${fmt(days[4], "d MMM yyyy")}`

  return (
    <>
      <PageHeader
        title="Horario"
        subtitle={`${capitalize(range)} · ${weekCount} clase${weekCount === 1 ? '' : 's'}`}
        actions={
          <Button onClick={() => add(toISO(days[0]), 0)}>
            <Plus className="size-4" /> Añadir
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-xl border border-line bg-surface p-0.5">
          <IconButton label="Semana anterior" onClick={() => go(addWeeks(monday, -1))}>
            <ChevronLeft className="size-5" />
          </IconButton>
          <Button variant="ghost" size="sm" onClick={() => go(new Date())}>
            Hoy
          </Button>
          <IconButton label="Semana siguiente" onClick={() => go(addWeeks(monday, 1))}>
            <ChevronRight className="size-5" />
          </IconButton>
        </div>
        <Input type="date" className="w-auto" value={toISO(monday)} onChange={(e) => e.target.value && go(fromISO(e.target.value))} aria-label="Ir a la semana" />
        <p className="ml-auto hidden text-xs text-muted sm:block">Arrastra una clase para moverla · Pulsa para editarla</p>
      </div>

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        {desktop ? (
          <Card className="overflow-hidden">
            <div className="grid grid-cols-[4.5rem_repeat(5,minmax(0,1fr))]">
              <div className="border-b border-line" />
              {days.map((d) => (
                <DayHeader key={d.toISOString()} day={d} />
              ))}
              {SLOTS.map((slot) => (
                <Row key={String(slot)} slot={slot}>
                  {days.map((d) => {
                    const date = toISO(d)
                    return (
                      <Cell
                        key={date}
                        date={date}
                        slot={slot}
                        items={byCell.get(cellId(date, slot)) ?? []}
                        holiday={(byCell.get(cellId(date, 'all')) ?? []).some((s) => s.kind === 'holiday')}
                        subjectOf={subjectOf}
                        onOpen={open}
                        onAdd={add}
                      />
                    )
                  })}
                </Row>
              ))}
            </div>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {days.map((d) => {
              const date = toISO(d)
              const holiday = (byCell.get(cellId(date, 'all')) ?? []).some((s) => s.kind === 'holiday')
              return (
                <Card key={date} className="overflow-hidden">
                  <DayHeader day={d} inline />
                  <div className="flex flex-col gap-1.5 p-2">
                    {SLOTS.map((slot) => (
                      <div key={String(slot)} className="flex items-stretch gap-2">
                        <div className="w-11 shrink-0 pt-2 text-[11px] font-semibold tabular-nums text-muted">
                          {slot === 'all' ? 'Día' : SLOT_TIMES[slot].start}
                        </div>
                        <Cell
                          date={date}
                          slot={slot}
                          items={byCell.get(cellId(date, slot)) ?? []}
                          holiday={holiday}
                          subjectOf={subjectOf}
                          onOpen={open}
                          onAdd={add}
                          compact
                        />
                      </div>
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
        <DragOverlay dropAnimation={null}>
          {dragging ? <SessionCard session={dragging} subject={subjectOf(dragging)} overlay /> : null}
        </DragOverlay>
      </DndContext>

      {editing && <SessionEditor session={editing.s} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </>
  )
}

function DayHeader({ day, inline }: { day: Date; inline?: boolean }) {
  const isToday = isSameDay(day, new Date())
  return (
    <div
      className={cx(
        'flex items-center gap-2 border-b border-line px-3 py-2.5',
        !inline && 'justify-center border-l',
        isToday && 'bg-brand-50 dark:bg-brand-500/10',
      )}
    >
      <span className={cx('text-xs font-semibold uppercase tracking-wide', isToday ? 'text-brand-600 dark:text-brand-300' : 'text-muted')}>
        {fmt(day, 'EEEE')}
      </span>
      <span
        className={cx(
          'flex size-7 items-center justify-center rounded-full text-sm font-bold',
          isToday && 'bg-brand-600 text-white',
        )}
      >
        {fmt(day, 'd')}
      </span>
      {inline && <span className="text-xs text-muted">{fmt(day, 'MMMM')}</span>}
    </div>
  )
}

function Row({ slot, children }: { slot: Slot; children: ReactNode }) {
  return (
    <>
      <div className="flex flex-col justify-start border-b border-line px-2 py-2 text-[11px] font-semibold tabular-nums text-muted">
        {slot === 'all' ? (
          'Todo el día'
        ) : (
          <>
            <span>{SLOT_TIMES[slot].start}</span>
            <span className="font-normal">{SLOT_TIMES[slot].end}</span>
          </>
        )}
      </div>
      {children}
    </>
  )
}

function Cell({
  date,
  slot,
  items,
  holiday,
  subjectOf,
  onOpen,
  onAdd,
  compact,
}: {
  date: string
  slot: Slot
  items: Session[]
  holiday: boolean
  subjectOf: (s: Session) => Subject | undefined
  onOpen: (s: Session) => void
  onAdd: (date: string, slot: Slot) => void
  compact?: boolean
}) {
  const { setNodeRef, isOver } = useDroppable({ id: cellId(date, slot) })
  const isPast = date < todayISO()
  return (
    <div
      ref={setNodeRef}
      className={cx(
        'group relative flex min-w-0 flex-1 flex-col gap-1.5 p-1.5 transition-colors',
        compact ? 'min-h-11 rounded-xl border border-dashed border-line' : 'border-b border-l border-line',
        !compact && (slot === 'all' ? 'min-h-14' : 'min-h-28'),
        holiday && slot !== 'all' && 'bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--line)_6px,var(--line)_7px)]',
        isOver && 'bg-brand-50 ring-2 ring-inset ring-brand-400 dark:bg-brand-500/10',
        isPast && 'opacity-70',
      )}
    >
      {items.map((s) => (
        <DraggableSession key={s.id} session={s} subject={subjectOf(s)} onOpen={onOpen} />
      ))}
      <button
        onClick={() => onAdd(date, slot)}
        aria-label="Añadir sesión"
        className={cx(
          'flex cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-brand-600',
          items.length ? 'h-6 opacity-0 group-hover:opacity-100 focus:opacity-100' : 'min-h-8 flex-1 opacity-0 group-hover:opacity-100 focus:opacity-100',
          compact && !items.length && 'opacity-40',
        )}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

function DraggableSession({ session, subject, onOpen }: { session: Session; subject?: Subject; onOpen: (s: Session) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: session.id })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => onOpen(session)} className={cx('touch-manipulation', isDragging && 'opacity-30')}>
      <SessionCard session={session} subject={subject} />
    </div>
  )
}

function SessionCard({ session: s, subject, overlay }: { session: Session; subject?: Subject; overlay?: boolean }) {
  const color = s.kind === 'holiday' ? '#94a3b8' : (subject?.color ?? '#64748b')
  return (
    <div
      className={cx(
        'relative flex cursor-grab items-start gap-1 rounded-lg border-l-[3px] px-2 py-1.5 text-left select-none active:cursor-grabbing',
        overlay && 'rotate-1 shadow-pop',
      )}
      style={{ borderColor: color, background: overlay ? 'var(--surface)' : tint(color, s.kind === 'class' ? 14 : 10) }}
    >
      <div className="min-w-0 flex-1">
        {s.kind === 'class' && subject ? (
          <>
            <p className="truncate text-[13px] font-bold" style={{ color }}>
              {subject.code}
            </p>
            {s.teacher && <p className="truncate text-[11px] text-muted">{s.teacher}</p>}
          </>
        ) : (
          <p className={cx('text-xs font-semibold', s.kind === 'holiday' ? 'text-muted' : '')}>{s.title || subject?.code || 'Evento'}</p>
        )}
        {s.note && <p className="mt-0.5 line-clamp-2 text-[11px] italic text-muted">{s.note}</p>}
      </div>
      {s.modified && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-500" title="Modificada respecto al horario original" />}
      <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted/50" />
    </div>
  )
}
