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
import { addDays, addMonths, endOfMonth, format, isSameMonth, parse, startOfMonth } from 'date-fns'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Loader2, MapPin, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Card, cx, IconButton, PageHeader, tint } from '@/components/ui'
import { eventDays, eventTime, useGEvents } from '@/features/gcal/events'
import { gcalConfigured, type GEvent } from '@/features/gcal/gcal'
import { TaskEditor, TaskItem } from '@/features/tasks/Tasks'
import { newTask, patchTask } from '@/lib/actions'
import { capitalize, fmt, mondayOf, toISO, todayISO } from '@/lib/dates'
import { useIsDesktop, useLocalState } from '@/lib/hooks'
import { useData } from '@/lib/store'
import { SLOT_TIMES, type Session, type Subject, type Task } from '@/lib/types'
import { EventEditor } from './EventEditor'

const GOOGLE_COLOR = '#039be5'
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

type DayItems = { tasks: Task[]; events: GEvent[]; classes: Session[] }

export default function CalendarPage() {
  const [params, setParams] = useSearchParams()
  const month = useMemo(() => {
    const m = params.get('mes')
    return m ? parse(m, 'yyyy-MM', new Date()) : startOfMonth(new Date())
  }, [params])
  const [selected, setSelected] = useState(() => todayISO())
  const [show, setShow] = useLocalState('mt:cal-filters', { google: true, classes: false, done: false })
  const [editingTask, setEditingTask] = useState<{ t: Task; isNew?: boolean } | null>(null)
  const [editingEvent, setEditingEvent] = useState<{ ev: GEvent | null; date: string } | null>(null)
  const [dragging, setDragging] = useState<{ kind: 't'; t: Task } | { kind: 'g'; ev: GEvent } | null>(null)
  const desktop = useIsDesktop()

  const tasks = useData((d) => d.tasks)
  const subjects = useData((d) => d.subjects)
  const sessions = useData((d) => d.sessions)
  const g = useGEvents()

  const gridStart = mondayOf(startOfMonth(month))
  const weeks = Math.ceil((endOfMonth(month).getTime() - gridStart.getTime()) / (7 * 86400_000) + 0.01)
  const days = Array.from({ length: Math.max(5, weeks) * 7 }, (_, i) => addDays(gridStart, i))
  const gridEnd = addDays(days[days.length - 1], 1)

  const startKey = toISO(gridStart)
  useEffect(() => {
    if (show.google) void useGEvents.getState().load(gridStart, gridEnd)
  }, [startKey, show.google])

  const byDay = useMemo(() => {
    const m = new Map<string, DayItems>()
    const get = (iso: string) => {
      if (!m.has(iso)) m.set(iso, { tasks: [], events: [], classes: [] })
      return m.get(iso)!
    }
    for (const t of tasks) if (t.dueDate && (show.done || !t.done)) get(t.dueDate).tasks.push(t)
    if (show.google) for (const ev of g.events) for (const d of eventDays(ev)) get(d).events.push(ev)
    if (show.classes) for (const s of sessions) get(s.date).classes.push(s)
    for (const v of m.values()) {
      v.tasks.sort((a, b) => Number(a.done) - Number(b.done) || (a.dueTime ?? '').localeCompare(b.dueTime ?? ''))
      v.events.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start))
      v.classes.sort((a, b) => String(a.slot).localeCompare(String(b.slot)))
    }
    return m
  }, [tasks, g.events, sessions, show])

  const go = (m: Date) => setParams({ mes: format(m, 'yyyy-MM') }, { replace: true })
  const subjectOf = (id?: string | null) => subjects.find((s) => s.id === id)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  )
  const onDragStart = (e: DragStartEvent) => {
    const [kind, id] = String(e.active.id).split(':')
    if (kind === 't') {
      const t = tasks.find((x) => x.id === id)
      if (t) setDragging({ kind: 't', t })
    } else {
      const ev = g.events.find((x) => x.id === id)
      if (ev) setDragging({ kind: 'g', ev })
    }
  }
  const onDragEnd = (e: DragEndEvent) => {
    const d = dragging
    setDragging(null)
    if (!d || !e.over) return
    const to = String(e.over.id)
    setSelected(to)
    if (d.kind === 't' && d.t.dueDate !== to) patchTask(d.t.id, { dueDate: to })
    if (d.kind === 'g' && eventDays(d.ev)[0] !== to) void g.move(d.ev, to)
  }

  const sel = byDay.get(selected) ?? { tasks: [], events: [], classes: [] }

  return (
    <>
      <PageHeader
        title="Calendario"
        subtitle="Tareas y eventos de tu Google Calendar"
        actions={
          <Button onClick={() => setEditingTask({ t: newTask({ dueDate: selected }), isNew: true })}>
            <Plus className="size-4" /> Tarea
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-xl border border-line bg-surface p-0.5">
          <IconButton label="Mes anterior" onClick={() => go(addMonths(month, -1))}>
            <ChevronLeft className="size-5" />
          </IconButton>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              go(new Date())
              setSelected(todayISO())
            }}
          >
            Hoy
          </Button>
          <IconButton label="Mes siguiente" onClick={() => go(addMonths(month, 1))}>
            <ChevronRight className="size-5" />
          </IconButton>
        </div>
        <h2 className="text-lg font-bold">{capitalize(fmt(month, 'MMMM yyyy'))}</h2>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {gcalConfigured && (
            <Toggle on={show.google} onClick={() => setShow({ ...show, google: !show.google })} color={GOOGLE_COLOR}>
              Google
            </Toggle>
          )}
          <Toggle on={show.classes} onClick={() => setShow({ ...show, classes: !show.classes })}>
            Clases
          </Toggle>
          <Toggle on={show.done} onClick={() => setShow({ ...show, done: !show.done })}>
            Completadas
          </Toggle>
        </div>
      </div>

      {show.google && gcalConfigured && g.status !== 'ready' && g.status !== 'idle' && (
        <GoogleBanner status={g.status} error={g.error} onConnect={() => g.load(gridStart, gridEnd, true)} />
      )}

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="overflow-hidden">
            <div className="grid grid-cols-7 border-b border-line bg-surface-2">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2 text-center text-xs font-semibold text-muted">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const iso = toISO(d)
                return (
                  <DayCell
                    key={iso}
                    iso={iso}
                    day={d}
                    inMonth={isSameMonth(d, month)}
                    selected={iso === selected}
                    items={byDay.get(iso)}
                    desktop={desktop}
                    subjectOf={subjectOf}
                    onSelect={() => setSelected(iso)}
                    onOpenTask={(t) => setEditingTask({ t })}
                    onOpenEvent={(ev) => setEditingEvent({ ev, date: iso })}
                  />
                )
              })}
            </div>
          </Card>

          <Card className="self-start">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{fmt(selected, 'EEEE')}</p>
                <p className="text-lg font-bold">{fmt(selected, "d 'de' MMMM")}</p>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="soft" onClick={() => setEditingTask({ t: newTask({ dueDate: selected }), isNew: true })}>
                  <Plus className="size-4" /> Tarea
                </Button>
                {gcalConfigured && g.status === 'ready' && (
                  <Button size="sm" variant="secondary" onClick={() => setEditingEvent({ ev: null, date: selected })} title="Nuevo evento en Google Calendar">
                    <CalendarPlus className="size-4" /> Evento
                  </Button>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1 p-2">
              {sel.classes.length + sel.events.length + sel.tasks.length === 0 && (
                <p className="px-2 py-6 text-center text-sm text-muted">Nada este día.</p>
              )}
              {sel.classes.map((s) => {
                const sub = subjectOf(s.subjectId)
                const color = s.kind === 'holiday' ? '#94a3b8' : (sub?.color ?? '#64748b')
                return (
                  <div key={s.id} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ background: tint(color, 10) }}>
                    <span className="w-12 shrink-0 text-xs font-semibold tabular-nums text-muted">
                      {s.slot === 'all' ? 'Día' : SLOT_TIMES[s.slot].start}
                    </span>
                    <span className="truncate text-sm font-medium">
                      {s.kind === 'class' ? `Clase ${sub?.code ?? ''}` : s.title}
                      {s.teacher ? <span className="text-muted"> · {s.teacher}</span> : null}
                    </span>
                  </div>
                )
              })}
              {sel.events.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => setEditingEvent({ ev, date: selected })}
                  className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-surface-2"
                >
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: GOOGLE_COLOR }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{ev.title}</span>
                    <span className="block text-xs text-muted">
                      {ev.allDay ? 'Todo el día' : `${eventTime(ev)} – ${format(new Date(ev.end), 'HH:mm')}`}
                      {ev.location && (
                        <>
                          {' · '}
                          <MapPin className="inline size-3" /> {ev.location}
                        </>
                      )}
                    </span>
                  </span>
                </button>
              ))}
              {sel.tasks.map((t) => (
                <TaskItem key={t.id} task={t} onOpen={(x) => setEditingTask({ t: x })} />
              ))}
            </div>
          </Card>
        </div>

        <DragOverlay dropAnimation={null}>
          {dragging?.kind === 't' ? (
            <Chip label={dragging.t.title} color={subjectOf(dragging.t.subjectId)?.color ?? '#64748b'} overlay />
          ) : dragging?.kind === 'g' ? (
            <Chip label={dragging.ev.title} color={GOOGLE_COLOR} time={eventTime(dragging.ev)} overlay />
          ) : null}
        </DragOverlay>
      </DndContext>

      {editingTask && <TaskEditor task={editingTask.t} isNew={editingTask.isNew} onClose={() => setEditingTask(null)} />}
      {editingEvent && <EventEditor event={editingEvent.ev} date={editingEvent.date} onClose={() => setEditingEvent(null)} />}
    </>
  )
}

function Toggle({ on, onClick, color, children }: { on: boolean; onClick: () => void; color?: string; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition',
        on ? 'border-transparent bg-brand-600 text-white' : 'border-line text-muted hover:text-ink',
      )}
      style={on && color ? { background: color } : undefined}
    >
      {on && <Check className="size-3" strokeWidth={3} />}
      {children}
    </button>
  )
}

function GoogleBanner({ status, error, onConnect }: { status: string; error?: string; onConnect: () => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
      {status === 'loading' ? (
        <>
          <Loader2 className="size-4 animate-spin text-brand-600" /> Cargando eventos de Google Calendar…
        </>
      ) : (
        <>
          <span className="flex-1">
            {status === 'error' ? `No se pudieron cargar los eventos: ${error}` : 'Conecta Google Calendar para ver tus eventos en el calendario.'}
          </span>
          <Button size="sm" onClick={onConnect}>
            <RefreshCw className="size-4" /> {status === 'error' ? 'Reintentar' : 'Conectar'}
          </Button>
        </>
      )}
    </div>
  )
}

function DayCell({
  iso,
  day,
  inMonth,
  selected,
  items,
  desktop,
  subjectOf,
  onSelect,
  onOpenTask,
  onOpenEvent,
}: {
  iso: string
  day: Date
  inMonth: boolean
  selected: boolean
  items?: DayItems
  desktop: boolean
  subjectOf: (id?: string | null) => Subject | undefined
  onSelect: () => void
  onOpenTask: (t: Task) => void
  onOpenEvent: (ev: GEvent) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: iso })
  const isToday = iso === todayISO()
  const weekend = day.getDay() === 0 || day.getDay() === 6
  const holiday = items?.classes.some((c) => c.kind === 'holiday')
  const all = [
    ...(items?.classes.filter((c) => c.kind !== 'holiday') ?? []).map((c) => ({ key: c.id, node: <ClassChip s={c} sub={subjectOf(c.subjectId)} /> })),
    ...(items?.events ?? []).map((ev) => ({
      key: `g${ev.id}`,
      node: <DraggableChip id={`g:${ev.id}`} label={ev.title} time={eventTime(ev)} color={GOOGLE_COLOR} onOpen={() => onOpenEvent(ev)} />,
    })),
    ...(items?.tasks ?? []).map((t) => ({
      key: `t${t.id}`,
      node: (
        <DraggableChip
          id={`t:${t.id}`}
          label={`${subjectOf(t.subjectId)?.code ? subjectOf(t.subjectId)!.code + ' · ' : ''}${t.title}`}
          color={subjectOf(t.subjectId)?.color ?? '#64748b'}
          task
          done={t.done}
          onOpen={() => onOpenTask(t)}
        />
      ),
    })),
  ]
  const max = 3
  const dots = [
    ...(items?.events ?? []).map(() => GOOGLE_COLOR),
    ...(items?.tasks ?? []).map((t) => subjectOf(t.subjectId)?.color ?? '#64748b'),
    ...(items?.classes.filter((c) => c.kind === 'class') ?? []).map((c) => subjectOf(c.subjectId)?.color ?? '#64748b'),
  ]

  return (
    <div
      ref={setNodeRef}
      onClick={onSelect}
      className={cx(
        'relative flex min-w-0 cursor-pointer flex-col gap-1 border-r border-b border-line p-1 transition-colors md:min-h-28 md:p-1.5 [&:nth-child(7n)]:border-r-0',
        'min-h-14',
        !inMonth && 'bg-surface-2/60',
        weekend && inMonth && 'bg-surface-2/40',
        holiday && 'bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--line)_6px,var(--line)_7px)]',
        selected && 'ring-2 ring-inset ring-brand-500',
        isOver && 'bg-brand-50 dark:bg-brand-500/10',
      )}
    >
      <span
        className={cx(
          'flex size-6 items-center justify-center self-center rounded-full text-xs font-semibold md:self-start',
          isToday ? 'bg-brand-600 text-white' : inMonth ? '' : 'text-muted/60',
        )}
      >
        {day.getDate()}
      </span>
      {desktop ? (
        <>
          {all.slice(0, max).map((x) => (
            <div key={x.key}>{x.node}</div>
          ))}
          {all.length > max && <span className="px-1 text-[11px] font-medium text-muted">+{all.length - max} más</span>}
        </>
      ) : (
        dots.length > 0 && (
          <div className="flex flex-wrap justify-center gap-0.5">
            {dots.slice(0, 4).map((c, i) => (
              <span key={i} className="size-1.5 rounded-full" style={{ background: c }} />
            ))}
          </div>
        )
      )}
      <span className="sr-only">{iso}</span>
    </div>
  )
}

function Chip({ label, color, time, task, done, overlay }: { label: string; color: string; time?: string; task?: boolean; done?: boolean; overlay?: boolean }) {
  return (
    <div
      className={cx(
        'flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-tight',
        done && 'line-through opacity-50',
        overlay && 'max-w-48 shadow-pop',
      )}
      style={
        task
          ? { background: overlay ? 'var(--surface)' : tint(color, 16), color: 'var(--ink)', borderLeft: `3px solid ${color}` }
          : { background: overlay ? 'var(--surface)' : tint(color, 14), color: 'var(--ink)' }
      }
    >
      {!task && <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />}
      {time && <span className="shrink-0 tabular-nums text-muted">{time}</span>}
      <span className="truncate">{label}</span>
    </div>
  )
}

function DraggableChip({ id, onOpen, ...chip }: { id: string; label: string; color: string; time?: string; task?: boolean; done?: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={(e) => {
        e.stopPropagation()
        onOpen()
      }}
      className={cx('cursor-grab touch-manipulation active:cursor-grabbing', isDragging && 'opacity-30')}
    >
      <Chip {...chip} />
    </div>
  )
}

function ClassChip({ s, sub }: { s: Session; sub?: Subject }) {
  const color = sub?.color ?? '#64748b'
  return (
    <div className="flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-tight text-muted ring-1 ring-inset" style={{ ['--tw-ring-color' as string]: tint(color, 45) }}>
      <span className="shrink-0 tabular-nums">{s.slot === 'all' ? '' : SLOT_TIMES[s.slot].start}</span>
      <span className="truncate font-semibold" style={{ color }}>
        {s.kind === 'class' ? sub?.code : s.title}
      </span>
    </div>
  )
}
