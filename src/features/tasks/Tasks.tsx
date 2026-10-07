import { CalendarCheck, CalendarClock, Check, Clock, Plus, Timer, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Button, cx, Field, Input, Modal, Select, SubjectPill, Textarea } from '@/components/ui'
import { PlayTaskButton } from '@/features/pomodoro/Pomodoro'
import { gcalConfigured } from '@/features/gcal/gcal'
import { creditFocus, deleteTask, needsCalendar, newTask, saveTask, syncTask, toggleDone } from '@/lib/actions'
import { daysUntil, fmtDuration, relativeDay } from '@/lib/dates'
import { useData } from '@/lib/store'
import type { Subject, Task } from '@/lib/types'

function dueTone(t: Task): string {
  if (!t.dueDate || t.done) return 'text-muted'
  const n = daysUntil(t.dueDate)
  if (n < 0) return 'text-red-600 dark:text-red-400'
  if (n === 0) return 'text-amber-600 dark:text-amber-400'
  if (n <= 3) return 'text-brand-600 dark:text-brand-300'
  return 'text-muted'
}

export function TaskItem({ task, showSubject = true, onOpen }: { task: Task; showSubject?: boolean; onOpen: (t: Task) => void }) {
  const subject = useData((d) => d.subjects.find((s) => s.id === task.subjectId))
  const color = subject?.color ?? '#64748b'

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(task)}
      className={cx(
        'group flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand-500',
        task.done && 'opacity-55',
      )}
    >
      <button
        aria-label={task.done ? 'Marcar pendiente' : 'Completar'}
        onClick={(e) => {
          e.stopPropagation()
          toggleDone(task)
        }}
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition"
        style={{ borderColor: color, background: task.done ? color : 'transparent' }}
      >
        {task.done && <Check className="size-3.5 text-white" strokeWidth={3} />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cx('truncate text-[15px] font-medium', task.done && 'line-through')}>{task.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {showSubject && subject && <SubjectPill code={subject.code} color={subject.color} />}
          {task.dueDate && (
            <span className={cx('inline-flex items-center gap-1 font-medium', dueTone(task))}>
              <Clock className="size-3" />
              {task.approxDate ? '≈ ' : ''}
              {relativeDay(task.dueDate)}
              {task.dueTime ? ` · ${task.dueTime}` : ''}
            </span>
          )}
          {task.focusMinutes > 0 && (
            <span className="inline-flex items-center gap-1 text-muted">
              <Timer className="size-3" /> {fmtDuration(task.focusMinutes)}
            </span>
          )}
          {gcalConfigured &&
            task.dueDate &&
            (needsCalendar(task) ? (
              <CalendarClock className="size-3.5 text-amber-500" aria-label="Pendiente de sincronizar" />
            ) : task.gcalEventId ? (
              <CalendarCheck className="size-3.5 text-brand-500" aria-label="En Google Calendar" />
            ) : null)}
        </div>
      </div>

      <button
        aria-label="Eliminar tarea"
        title="Eliminar"
        onClick={(e) => {
          e.stopPropagation()
          deleteTask(task)
        }}
        className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 dark:hover:bg-red-500/10"
      >
        <Trash2 className="size-4" />
      </button>
      {!task.done && <PlayTaskButton taskId={task.id} />}
    </div>
  )
}

export function TaskList({
  tasks,
  showSubject = true,
  empty,
}: {
  tasks: Task[]
  showSubject?: boolean
  empty?: ReactNode
}) {
  const [editing, setEditing] = useState<Task | null>(null)
  return (
    <>
      {tasks.length === 0 ? (
        empty
      ) : (
        <div className="flex flex-col">
          {tasks.map((t) => (
            <TaskItem key={t.id} task={t} showSubject={showSubject} onOpen={setEditing} />
          ))}
        </div>
      )}
      {editing && <TaskEditor task={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function SubjectSelect({
  value,
  onChange,
  subjects,
  allowNone = true,
}: {
  value: string | null
  onChange: (v: string | null) => void
  subjects: Subject[]
  allowNone?: boolean
}) {
  const groups: [string, Subject[]][] = [
    ['1er cuatrimestre', subjects.filter((s) => s.semester === 1 && !s.archived)],
    ['2º cuatrimestre', subjects.filter((s) => s.semester === 2 && !s.archived)],
    ['Otros', subjects.filter((s) => s.semester === 0 && !s.archived)],
  ]
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      {allowNone && <option value="">Sin asignatura</option>}
      {groups
        .filter(([, l]) => l.length)
        .map(([label, list]) => (
          <optgroup key={label} label={label}>
            {list.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </optgroup>
        ))}
    </Select>
  )
}

export function TaskEditor({ task, onClose, isNew }: { task: Task; onClose: () => void; isNew?: boolean }) {
  const subjects = useData((d) => d.subjects)
  const live = useData((d) => d.tasks.find((t) => t.id === task.id)) ?? task
  const [draft, setDraft] = useState<Task>(task)
  const [syncing, setSyncing] = useState(false)
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!draft.title.trim()) return
    // Conserva contadores que pueden haber cambiado mientras el editor estaba abierto
    saveTask({
      ...draft,
      title: draft.title.trim(),
      focusMinutes: live.focusMinutes,
      gcalEventId: live.gcalEventId ?? null,
      gcalDirty: live.gcalDirty,
    })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nueva tarea' : 'Editar tarea'}
      footer={
        <>
          {!isNew && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600 hover:text-red-700"
              onClick={() => {
                deleteTask(live)
                onClose()
              }}
            >
              <Trash2 className="size-4" /> Eliminar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => submit()} disabled={!draft.title.trim()}>
            Guardar
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Título" className="col-span-2">
          <Input autoFocus={isNew} value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="Ej. Práctica 2 de FIGV" />
        </Field>
        <Field label="Asignatura" className="col-span-2">
          <SubjectSelect value={draft.subjectId} onChange={(v) => set('subjectId', v)} subjects={subjects} />
        </Field>
        <Field label="Fecha límite">
          <Input type="date" value={draft.dueDate ?? ''} onChange={(e) => set('dueDate', e.target.value || null)} />
        </Field>
        <Field label="Hora (opcional)">
          <Input type="time" value={draft.dueTime ?? ''} disabled={!draft.dueDate} onChange={(e) => set('dueTime', e.target.value || null)} />
        </Field>
        {draft.dueDate && (
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-brand-600" checked={!!draft.approxDate} onChange={(e) => set('approxDate', e.target.checked)} />
            Fecha orientativa (aún sin confirmar)
          </label>
        )}
        <Field label="Notas" className="col-span-2">
          <Textarea value={draft.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Enlaces, enunciado, entregables…" />
        </Field>
        {!isNew && (
          <div className="col-span-2 flex flex-col gap-3 rounded-xl bg-surface-2 px-3 py-3 text-sm">
            <AddTime taskId={live.id} total={live.focusMinutes} />
            {gcalConfigured && live.dueDate && (
              <span className="flex items-center gap-2 border-t border-line pt-3">
                {live.gcalEventId && !needsCalendar(live) ? (
                  <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-300">
                    <CalendarCheck className="size-4" /> En Calendar
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="soft"
                    disabled={syncing}
                    onClick={async () => {
                      setSyncing(true)
                      await syncTask(live)
                      setSyncing(false)
                    }}
                  >
                    <CalendarClock className="size-4" /> {syncing ? 'Sincronizando…' : 'Añadir a Calendar'}
                  </Button>
                )}
              </span>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

/** Tiempo dedicado a la tarea + registro manual (por si se trabaja sin temporizador). */
function AddTime({ taskId, total }: { taskId: string; total: number }) {
  const [custom, setCustom] = useState('')
  const add = (min: number) => min > 0 && creditFocus(taskId, min, 'manual')
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-auto inline-flex items-center gap-1.5 font-medium">
        <Timer className="size-4 text-brand-600 dark:text-brand-300" />
        {total > 0 ? `${fmtDuration(total)} dedicados` : 'Sin tiempo registrado'}
      </span>
      {[15, 30, 60].map((m) => (
        <Button key={m} type="button" size="sm" variant="secondary" onClick={() => add(m)}>
          +{m === 60 ? '1 h' : `${m} min`}
        </Button>
      ))}
      <span className="flex items-center gap-1">
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          placeholder="min"
          aria-label="Minutos a añadir"
          className="h-8 w-16 text-center"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(Number(custom))
              setCustom('')
            }
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="soft"
          disabled={!Number(custom)}
          onClick={() => {
            add(Number(custom))
            setCustom('')
          }}
        >
          Añadir
        </Button>
      </span>
    </div>
  )
}

/** Alta rápida: título + (asignatura) + fecha. */
export function QuickAdd({ subjectId, autoFocus }: { subjectId?: string; autoFocus?: boolean }) {
  const subjects = useData((d) => d.subjects)
  const [title, setTitle] = useState('')
  const [sid, setSid] = useState<string | null>(subjectId ?? null)
  const [due, setDue] = useState('')

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    saveTask(newTask({ title: title.trim(), subjectId: subjectId ?? sid, dueDate: due || null }))
    setTitle('')
    setDue('')
  }

  return (
    <form onSubmit={add} className="flex flex-col gap-2">
      <Input autoFocus={autoFocus} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Añadir tarea…" />
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        {!subjectId && (
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <SubjectSelect value={sid} onChange={setSid} subjects={subjects} />
          </div>
        )}
        <Input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          className={subjectId ? 'min-w-0 flex-1' : 'min-w-0 flex-1 sm:w-40 sm:flex-none'}
          aria-label="Fecha límite"
        />
        <Button type="submit" disabled={!title.trim()} aria-label="Añadir" className="shrink-0 px-3">
          <Plus className="size-5" />
        </Button>
      </div>
    </form>
  )
}
