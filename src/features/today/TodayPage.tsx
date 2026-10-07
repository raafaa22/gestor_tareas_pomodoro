import { AlertTriangle, CalendarDays, CheckCircle2, ChevronRight, Flame, ListTodo, Plus, Timer } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, cx, EmptyState, PageHeader, SubjectPill, tint } from '@/components/ui'
import { FocusView } from '@/features/pomodoro/Pomodoro'
import { usePomodoro } from '@/features/pomodoro/store'
import { TaskEditor, TaskList, QuickAdd } from '@/features/tasks/Tasks'
import { TimeSummaryCard, useWeekMinutes } from '@/features/time/TimeSummary'
import { newTask } from '@/lib/actions'
import { capitalize, daysUntil, fmt, fmtHours, relativeDay, todayISO } from '@/lib/dates'
import { BUCKET_LABEL, BUCKET_ORDER, bucketOf, sortByUrgency, type Bucket } from '@/lib/priority'
import { useData } from '@/lib/store'
import { SLOT_TIMES, type Session, type Task } from '@/lib/types'

function greeting() {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

export default function TodayPage() {
  const tasks = useData((d) => d.tasks)
  const subjects = useData((d) => d.subjects)
  const [filter, setFilter] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false)
  const [creating, setCreating] = useState<Task | null>(null)

  const pending = useMemo(() => sortByUrgency(tasks.filter((t) => !t.done)), [tasks])
  const filtered = filter ? pending.filter((t) => t.subjectId === filter) : pending
  const groups = useMemo(() => {
    const m = new Map<Bucket, Task[]>()
    for (const t of filtered) {
      const b = bucketOf(t)
      if (!m.has(b)) m.set(b, [])
      m.get(b)!.push(t)
    }
    return BUCKET_ORDER.filter((b) => m.has(b)).map((b) => [b, m.get(b)!] as const)
  }, [filtered])

  const doneRecent = tasks
    .filter((t) => t.done && (!filter || t.subjectId === filter))
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  const weekMin = useWeekMinutes()

  const stats = [
    { label: 'Vencidas', value: pending.filter((t) => bucketOf(t) === 'overdue').length, icon: AlertTriangle, tone: 'text-red-600 bg-red-50 dark:bg-red-500/15 dark:text-red-400' },
    { label: 'Para hoy', value: pending.filter((t) => bucketOf(t) === 'today').length, icon: Flame, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400' },
    {
      label: 'Próximos 7 días',
      value: pending.filter((t) => t.dueDate && daysUntil(t.dueDate) > 0 && daysUntil(t.dueDate) <= 7).length,
      icon: ListTodo,
      tone: 'text-brand-600 bg-brand-50 dark:bg-brand-500/15 dark:text-brand-300',
    },
    {
      label: 'Dedicado esta semana',
      value: fmtHours(weekMin),
      icon: Timer,
      tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
  ]

  const subjectsWithTasks = subjects.filter((s) => pending.some((t) => t.subjectId === s.id))

  return (
    <>
      <PageHeader
        title={`${greeting()}, Rafa`}
        subtitle={capitalize(fmt(new Date(), "EEEE, d 'de' MMMM"))}
        actions={
          <Button onClick={() => setCreating(newTask({ subjectId: filter }))}>
            <Plus className="size-4" /> Nueva tarea
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="flex items-center gap-3 p-3.5">
            <span className={cx('flex size-10 items-center justify-center rounded-xl', s.tone)}>
              <s.icon className="size-5" />
            </span>
            <div>
              <p className="text-2xl font-bold leading-none tabular-nums">{s.value}</p>
              <p className="mt-1 text-xs text-muted">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="border-b border-line p-4">
            <h2 className="mb-3 font-semibold">Tareas pendientes</h2>
            <QuickAdd />
            {subjectsWithTasks.length > 0 && (
              <div className="scrollbar-none -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
                <Chip active={!filter} onClick={() => setFilter(null)}>
                  Todas
                </Chip>
                {subjectsWithTasks.map((s) => (
                  <Chip key={s.id} active={filter === s.id} color={s.color} onClick={() => setFilter(filter === s.id ? null : s.id)}>
                    {s.code}
                  </Chip>
                ))}
              </div>
            )}
          </div>
          <div className="p-2">
            {groups.length === 0 ? (
              <EmptyState icon={<CheckCircle2 className="size-6" />} title="¡Todo al día!">
                No tienes tareas pendientes{filter ? ' en esta asignatura' : ''}.
              </EmptyState>
            ) : (
              groups.map(([b, list]) => (
                <section key={b} className="mb-1">
                  <h3
                    className={cx(
                      'px-3 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide',
                      b === 'overdue' ? 'text-red-600 dark:text-red-400' : b === 'today' ? 'text-amber-600 dark:text-amber-400' : 'text-muted',
                    )}
                  >
                    {BUCKET_LABEL[b]} · {list.length}
                  </h3>
                  <TaskList tasks={list} />
                </section>
              ))
            )}
            {doneRecent.length > 0 && (
              <div className="border-t border-line px-1 pt-2">
                <button className="cursor-pointer px-2 py-1 text-sm text-muted hover:text-ink" onClick={() => setShowDone((v) => !v)}>
                  {showDone ? 'Ocultar' : 'Ver'} completadas ({doneRecent.length})
                </button>
                {showDone && <TaskList tasks={doneRecent.slice(0, 30)} />}
              </div>
            )}
          </div>
        </Card>

        <div className="flex flex-col gap-5">
          <PomodoroCard topTask={pending[0]} />
          <ClassesCard />
          <TimeSummaryCard />
        </div>
      </div>

      {creating && <TaskEditor task={creating} isNew onClose={() => setCreating(null)} />}
    </>
  )
}

function Chip({ active, color, onClick, children }: { active: boolean; color?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition',
        active ? 'border-transparent text-white' : 'border-line text-muted hover:text-ink',
      )}
      style={active ? { background: color ?? 'var(--color-brand-600)' } : undefined}
    >
      {children}
    </button>
  )
}

function PomodoroCard({ topTask }: { topTask?: Task }) {
  const [open, setOpen] = useState(false)
  const { status, start } = usePomodoro()
  const subject = useData((d) => d.subjects.find((s) => s.id === topTask?.subjectId))
  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white">
        <div className="flex items-center gap-2 text-sm font-medium text-white/80">
          <Timer className="size-4" /> Pomodoro
        </div>
        {status !== 'idle' ? (
          <p className="mt-2 text-sm">Tienes un pomodoro en marcha.</p>
        ) : topTask ? (
          <p className="mt-2 text-sm">
            Siguiente tarea: <span className="font-semibold">{subject ? `[${subject.code}] ` : ''}{topTask.title}</span>
          </p>
        ) : (
          <p className="mt-2 text-sm">Concéntrate 25 minutos sin distracciones.</p>
        )}
        <div className="mt-4 flex gap-2">
          {status === 'idle' && (
            <Button variant="inverse" onClick={() => start(topTask?.id ?? null)}>
              Empezar
            </Button>
          )}
          <Button variant="inverseGhost" onClick={() => setOpen(true)}>
            Abrir temporizador
          </Button>
        </div>
      </div>
      <FocusView open={open} onClose={() => setOpen(false)} />
    </Card>
  )
}

function ClassesCard() {
  const sessions = useData((d) => d.sessions)
  const subjects = useData((d) => d.subjects)
  const today = todayISO()
  const todays = sessions.filter((s) => s.date === today)
  const nextDay = useMemo(() => {
    if (todays.some((s) => s.kind === 'class')) return null
    return sessions
      .filter((s) => s.kind === 'class' && s.date > today)
      .sort((a, b) => a.date.localeCompare(b.date))[0]?.date
  }, [sessions, today, todays])
  const list = (nextDay ? sessions.filter((s) => s.date === nextDay) : todays).sort(bySlot)

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <CalendarDays className="size-4 text-brand-600" />
          {nextDay ? `Próximas clases · ${capitalize(relativeDay(nextDay))}` : 'Clases de hoy'}
        </h2>
        <Link to="/horario" className="flex items-center text-xs font-medium text-brand-600 hover:underline dark:text-brand-300">
          Horario <ChevronRight className="size-3.5" />
        </Link>
      </div>
      <div className="flex flex-col gap-2 p-3">
        {list.length === 0 ? (
          <p className="px-1 py-3 text-sm text-muted">No hay clases próximas en el horario.</p>
        ) : (
          list.map((s) => {
            const sub = subjects.find((x) => x.id === s.subjectId)
            const color = s.kind === 'holiday' ? '#94a3b8' : (sub?.color ?? '#64748b')
            return (
              <div key={s.id} className="flex items-center gap-3 rounded-xl p-2.5" style={{ background: tint(color, 10) }}>
                <div className="w-14 shrink-0 text-xs font-semibold tabular-nums text-muted">
                  {s.slot === 'all' ? 'Todo el día' : SLOT_TIMES[s.slot].start}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {sub && <SubjectPill code={sub.code} color={sub.color} />}
                    <span className="truncate text-sm font-medium">{s.title || sub?.name}</span>
                  </div>
                  {s.teacher && <p className="text-xs text-muted">{s.teacher}</p>}
                </div>
              </div>
            )
          })
        )}
      </div>
    </Card>
  )
}

const slotRank = (s: Session) => (s.slot === 'all' ? -1 : s.slot)
const bySlot = (a: Session, b: Session) => slotRank(a) - slotRank(b)
