import { ArrowLeft, CalendarDays, CheckCircle2, ClipboardList, Clock, ListTodo, Pencil, Plus, Timer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, Card, cx, EmptyState, PageHeader, Segmented, SubjectPill, tint } from '@/components/ui'
import { QuickAdd, TaskList } from '@/features/tasks/Tasks'
import { useSubjectMinutes } from '@/features/time/TimeSummary'
import { capitalize, fmt, fmtDuration, relativeDay, todayISO } from '@/lib/dates'
import { summarize } from '@/lib/grading'
import { sortByUrgency } from '@/lib/priority'
import { useData } from '@/lib/store'
import { SLOT_TIMES, type Subject } from '@/lib/types'
import { GradingPanel } from './GradingPanel'
import { emptySubject, SubjectEditor } from './SubjectEditor'

type Sem = '1' | '2' | '0'
const SEM_KEY = 'mt:subjects-tab'

function defaultSem(): Sem {
  try {
    const saved = localStorage.getItem(SEM_KEY) as Sem | null
    if (saved) return saved
  } catch {
    /* sin storage */
  }
  return todayISO() >= '2027-02-13' ? '2' : '1'
}

export default function SubjectsPage() {
  const subjects = useData((d) => d.subjects)
  const [sem, setSem] = useState<Sem>(defaultSem)
  const [creating, setCreating] = useState<Subject | null>(null)
  const list = subjects.filter((s) => String(s.semester) === sem)

  const changeSem = (v: Sem) => {
    setSem(v)
    try {
      localStorage.setItem(SEM_KEY, v)
    } catch {
      /* sin storage */
    }
  }

  return (
    <>
      <PageHeader
        title="Asignaturas"
        subtitle="Tareas y evaluación de cada asignatura"
        actions={
          <Button
            onClick={() => {
              const s = emptySubject(subjects.length)
              setCreating({ ...s, semester: Number(sem) as Subject['semester'] })
            }}
          >
            <Plus className="size-4" /> Nueva
          </Button>
        }
      />
      <Segmented
        className="mb-5"
        value={sem}
        onChange={changeSem}
        options={[
          { value: '1', label: '1er cuatri' },
          { value: '2', label: '2º cuatri' },
          { value: '0', label: 'Otros' },
        ]}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => (
          <SubjectCard key={s.id} subject={s} />
        ))}
      </div>
      {list.length === 0 && (
        <Card>
          <EmptyState icon={<ListTodo className="size-6" />} title="No hay asignaturas aquí" />
        </Card>
      )}
      {creating && <SubjectEditor subject={creating} isNew onClose={() => setCreating(null)} />}
    </>
  )
}

function SubjectCard({ subject }: { subject: Subject }) {
  const tasks = useData((d) => d.tasks)
  const pending = sortByUrgency(tasks.filter((t) => t.subjectId === subject.id && !t.done))
  const next = pending.find((t) => t.dueDate)
  const sum = summarize(subject)
  const minutes = useSubjectMinutes(subject.id)

  return (
    <Link
      to={`/asignaturas/${subject.id}`}
      className={cx(
        'group relative block overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop',
        subject.archived && 'opacity-60',
      )}
    >
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: subject.color }} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <SubjectPill code={subject.code} color={subject.color} />
          <h3 className="mt-2 line-clamp-2 font-semibold leading-snug">{subject.name}</h3>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1">
          <ListTodo className="size-3.5" /> {pending.length} pendiente{pending.length === 1 ? '' : 's'}
        </span>
        {next?.dueDate && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" /> {capitalize(relativeDay(next.dueDate))}
          </span>
        )}
        {minutes > 0 && (
          <span className="inline-flex items-center gap-1">
            <Timer className="size-3.5" /> {fmtDuration(minutes)}
          </span>
        )}
        {subject.criteria.length ? (
          <span className="inline-flex items-center gap-1">
            <ClipboardList className="size-3.5" /> {(sum.earned / 10).toLocaleString('es-ES', { maximumFractionDigits: 2 })} / 10
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <ClipboardList className="size-3.5" /> Sin criterios
          </span>
        )}
      </div>
      {subject.criteria.length > 0 && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: tint(subject.color, 15) }}>
          <div className="h-full rounded-full" style={{ width: `${Math.min(100, sum.earned)}%`, background: subject.color }} />
        </div>
      )}
    </Link>
  )
}

type Tab = 'tareas' | 'evaluacion' | 'clases'

export function SubjectDetailPage() {
  const { id } = useParams()
  const subject = useData((d) => d.subjects.find((s) => s.id === id))
  const tasks = useData((d) => d.tasks)
  const minutes = useSubjectMinutes(id ?? '')
  const [tab, setTab] = useState<Tab>('tareas')
  const [editing, setEditing] = useState(false)
  const [showDone, setShowDone] = useState(false)

  if (!subject) {
    return (
      <Card>
        <EmptyState icon={<ListTodo className="size-6" />} title="Asignatura no encontrada">
          <Link to="/asignaturas" className="text-brand-600">
            Volver
          </Link>
        </EmptyState>
      </Card>
    )
  }

  const own = tasks.filter((t) => t.subjectId === subject.id)
  const pending = sortByUrgency(own.filter((t) => !t.done))
  const done = own.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))

  return (
    <>
      <Link to="/asignaturas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Asignaturas
      </Link>
      <div className="relative mb-5 overflow-hidden rounded-3xl p-5 sm:p-6" style={{ background: tint(subject.color, 12) }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block rounded-lg px-2 py-1 text-sm font-bold text-white" style={{ background: subject.color }}>
              {subject.code}
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">{subject.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {subject.semester === 0 ? 'Otros' : `${subject.semester}º cuatrimestre`} · {pending.length} tareas pendientes
              {minutes > 0 ? ` · ${fmtDuration(minutes)} dedicados` : ''}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" /> Editar
          </Button>
        </div>
      </div>

      <Segmented
        className="mb-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tareas', label: `Tareas${pending.length ? ` · ${pending.length}` : ''}` },
          { value: 'evaluacion', label: 'Evaluación' },
          { value: 'clases', label: 'Clases' },
        ]}
      />

      {tab === 'tareas' && (
        <Card>
          <div className="border-b border-line p-4">
            <QuickAdd subjectId={subject.id} />
          </div>
          <div className="p-2">
            <TaskList
              tasks={pending}
              showSubject={false}
              empty={
                <EmptyState icon={<CheckCircle2 className="size-6" />} title="Sin tareas pendientes">
                  Añade la primera arriba.
                </EmptyState>
              }
            />
            {done.length > 0 && (
              <div className="border-t border-line px-1 pt-2">
                <button className="cursor-pointer px-2 py-1 text-sm text-muted hover:text-ink" onClick={() => setShowDone((v) => !v)}>
                  {showDone ? 'Ocultar' : 'Ver'} completadas ({done.length})
                </button>
                {showDone && <TaskList tasks={done} showSubject={false} />}
              </div>
            )}
          </div>
        </Card>
      )}
      {tab === 'evaluacion' && <GradingPanel subject={subject} />}
      {tab === 'clases' && <SubjectClasses subject={subject} />}

      {editing && <SubjectEditor subject={subject} onClose={() => setEditing(false)} />}
    </>
  )
}

function SubjectClasses({ subject }: { subject: Subject }) {
  const sessions = useData((d) => d.sessions)
  const today = todayISO()
  const [showPast, setShowPast] = useState(false)
  const own = useMemo(
    () =>
      sessions
        .filter((s) => s.subjectId === subject.id)
        .sort((a, b) => a.date.localeCompare(b.date) || String(a.slot).localeCompare(String(b.slot))),
    [sessions, subject.id],
  )
  const upcoming = own.filter((s) => s.date >= today)
  const past = own.filter((s) => s.date < today)
  const shown = showPast ? [...past, ...upcoming] : upcoming

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="font-semibold">
          {upcoming.length} sesiones próximas{past.length ? ` · ${past.length} pasadas` : ''}
        </h3>
        {past.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setShowPast((v) => !v)}>
            {showPast ? 'Ocultar pasadas' : 'Ver pasadas'}
          </Button>
        )}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={<CalendarDays className="size-6" />} title="No hay clases en el horario" />
      ) : (
        <div className="divide-y divide-line">
          {shown.map((s) => (
            <Link
              key={s.id}
              to={`/horario?semana=${s.date}`}
              className={cx('flex items-center gap-4 px-4 py-3 hover:bg-surface-2', s.date < today && 'opacity-50')}
            >
              <div className="w-12 shrink-0 text-center">
                <p className="text-[11px] font-semibold uppercase text-muted">{fmt(s.date, 'EEE')}</p>
                <p className="text-lg font-bold leading-tight">{fmt(s.date, 'd')}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {s.title || (s.slot === 'all' ? 'Todo el día' : `${SLOT_TIMES[s.slot].start} – ${SLOT_TIMES[s.slot].end}`)}
                  {s.modified && <span className="ml-2 text-xs font-semibold text-amber-600">modificada</span>}
                </p>
                <p className="text-xs text-muted">
                  {capitalize(fmt(s.date, "MMMM yyyy"))}
                  {s.teacher ? ` · ${s.teacher}` : ''}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  )
}
