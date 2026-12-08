import { CheckCircle2, Maximize2, Pause, Play, RotateCcw, SkipForward, Square, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, cx, IconButton, Modal, Select, SubjectPill } from '@/components/ui'
import { toggleDone } from '@/lib/actions'
import { useData } from '@/lib/store'
import { fmtDuration, todayISO } from '@/lib/dates'
import { sortByUrgency } from '@/lib/priority'
import { cycleCount, durationOf, formatMs, PHASE_LABEL, remainingNow, usePomodoro } from './store'

function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [active, ms])
  return now
}

/** Lógica en segundo plano: completa fases, sincroniza pestañas y actualiza el título. */
export function PomodoroRunner() {
  const s = usePomodoro()
  const now = useNow(s.status === 'running', 500)

  useEffect(() => {
    if (s.status === 'running' && s.endsAt && now >= s.endsAt) s.complete()
  }, [now, s])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === 'mt:pomodoro' && usePomodoro.persist.rehydrate()
    const onVisible = () => document.visibilityState === 'visible' && usePomodoro.persist.rehydrate()
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    const base = 'Máster · Tareas'
    document.title = s.status === 'running' ? `${formatMs(remainingNow(s, Math.max(now, Date.now())))} · ${PHASE_LABEL[s.phase]}` : base
  }, [now, s])

  return null
}

const PHASE_COLOR = { focus: '#2563eb', short: '#10b981', long: '#0d9488' } as const

function Ring({ progress, color, size = 240, stroke = 14 }: { progress: number; color: string; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-line" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        style={{ transition: 'stroke-dashoffset 0.5s linear' }}
      />
    </svg>
  )
}

/** Botón ▶️ para una tarea concreta. */
export function PlayTaskButton({ taskId, className }: { taskId: string; className?: string }) {
  const { taskId: active, status, phase, start, pause, resume } = usePomodoro()
  const isActive = active === taskId && phase === 'focus' && status !== 'idle'
  const running = isActive && status === 'running'
  return (
    <button
      aria-label={running ? 'Pausar pomodoro' : 'Iniciar pomodoro'}
      title={running ? 'Pausar' : 'Pomodoro'}
      onClick={(e) => {
        e.stopPropagation()
        if (running) pause()
        else if (isActive) resume()
        else start(taskId)
      }}
      className={cx(
        'inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition',
        running
          ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
          : 'bg-brand-50 text-brand-600 hover:bg-brand-600 hover:text-white dark:bg-brand-500/15 dark:text-brand-300',
        className,
      )}
    >
      {running ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4 translate-x-px" fill="currentColor" />}
    </button>
  )
}

function useActiveTask() {
  const taskId = usePomodoro((s) => s.taskId)
  const task = useData((d) => d.tasks.find((t) => t.id === taskId))
  const subject = useData((d) => d.subjects.find((x) => x.id === task?.subjectId))
  return { task, subject }
}

/** Mini reproductor flotante. */
export function PomodoroDock() {
  const s = usePomodoro()
  const [open, setOpen] = useState(false)
  const now = useNow(s.status === 'running')
  const { task, subject } = useActiveTask()
  const visible = s.status !== 'idle' || (s.phase !== 'focus' && s.taskId)

  return (
    <>
      {visible ? (
        <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-80">
          <div className="animate-pop-in flex items-center gap-3 rounded-2xl border border-line bg-surface/95 p-2.5 pl-3 shadow-pop backdrop-blur">
            <button className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" onClick={() => setOpen(true)}>
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ background: PHASE_COLOR[s.phase] }}
              >
                <Timer className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-mono text-lg font-semibold tabular-nums leading-tight">
                  {formatMs(remainingNow(s, now))}
                </span>
                <span className="block truncate text-xs text-muted">
                  {PHASE_LABEL[s.phase]}
                  {s.phase === 'focus' && task ? ` · ${subject ? subject.code + ' · ' : ''}${task.title}` : ''}
                </span>
              </span>
            </button>
            {s.status === 'running' ? (
              <IconButton label="Pausar" onClick={s.pause}>
                <Pause className="size-5" />
              </IconButton>
            ) : (
              <IconButton label="Continuar" onClick={s.resume}>
                <Play className="size-5" />
              </IconButton>
            )}
            <IconButton label="Ampliar" onClick={() => setOpen(true)} className="hidden sm:inline-flex">
              <Maximize2 className="size-4" />
            </IconButton>
          </div>
        </div>
      ) : null}
      <FocusView open={open} onClose={() => setOpen(false)} />
    </>
  )
}

export function FocusView({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = usePomodoro()
  const now = useNow(open && s.status === 'running')
  const tasks = useData((d) => d.tasks)
  const subjects = useData((d) => d.subjects)
  const { task, subject } = useActiveTask()
  const total = durationOf(s.phase)
  const remaining = remainingNow(s, now)
  const pending = sortByUrgency(tasks.filter((t) => !t.done))
  const today = todayISO()
  const todayMin = useData((d) => d.focus.reduce((a, f) => (f.date === today ? a + f.minutes : a), 0))
  const longEvery = useData((d) => d.settings.longEvery)
  const longBreakMin = useData((d) => d.settings.longBreakMin)
  const inCycle = cycleCount(s) % longEvery

  return (
    <Modal open={open} onClose={onClose} title="Pomodoro">
      <div className="flex flex-col items-center gap-5 py-2">
        <div className="relative">
          <Ring progress={total ? 1 - remaining / total : 0} color={PHASE_COLOR[s.phase]} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-sm font-medium" style={{ color: PHASE_COLOR[s.phase] }}>
              {PHASE_LABEL[s.phase]}
            </span>
            <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight">{formatMs(remaining)}</span>
            <span className="mt-1 text-xs text-muted">Hoy: {fmtDuration(todayMin)} de foco</span>
          </div>
        </div>

        <div className="w-full">
          <Select
            value={s.taskId ?? ''}
            onChange={(e) => usePomodoro.setState({ taskId: e.target.value || null })}
            aria-label="Tarea"
          >
            <option value="">Sin tarea asociada</option>
            {pending.map((t) => {
              const sub = subjects.find((x) => x.id === t.subjectId)
              return (
                <option key={t.id} value={t.id}>
                  {sub ? `[${sub.code}] ` : ''}
                  {t.title}
                </option>
              )
            })}
          </Select>
          {task && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
              <p className="flex items-center gap-2 text-xs text-muted">
                {subject && <SubjectPill code={subject.code} color={subject.color} />}
                {task.focusMinutes > 0 ? `${fmtDuration(task.focusMinutes)} dedicados` : 'Aún sin tiempo registrado'}
              </p>
              <Button
                size="sm"
                variant="soft"
                onClick={() => {
                  // Primero se completa (guarda la tarea entera) y después se abonan los minutos (solo ese campo)
                  toggleDone(task)
                  s.finishTask()
                  onClose()
                }}
              >
                <CheckCircle2 className="size-4" /> Completar tarea
              </Button>
            </div>
          )}
        </div>

        <div className="flex w-full items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5" aria-label={`${inCycle} de ${longEvery} pomodoros`}>
              {Array.from({ length: longEvery }, (_, i) => (
                <span
                  key={i}
                  className={cx('size-2.5 rounded-full', i < inCycle ? 'bg-brand-600' : 'bg-line')}
                />
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">
              {inCycle} de {longEvery} hasta el descanso de {longBreakMin} min
            </p>
          </div>
          <Button size="sm" variant="ghost" disabled={cycleCount(s) === 0} onClick={s.resetCycle} title="Se reinicia solo cada día">
            <RotateCcw className="size-4" /> Reiniciar
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <IconButton label="Terminar" onClick={s.stop} className="size-12 rounded-full border border-line">
            <Square className="size-5" />
          </IconButton>
          {s.status === 'running' ? (
            <Button className="h-14 w-36 rounded-full text-base" onClick={s.pause}>
              <Pause className="size-5" fill="currentColor" /> Pausar
            </Button>
          ) : (
            <Button className="h-14 w-36 rounded-full text-base" onClick={() => (s.status === 'idle' && s.phase === 'focus' ? s.start() : s.resume())}>
              <Play className="size-5" fill="currentColor" /> {s.status === 'paused' ? 'Seguir' : 'Empezar'}
            </Button>
          )}
          <IconButton label="Saltar fase" onClick={s.skip} className="size-12 rounded-full border border-line">
            <SkipForward className="size-5" />
          </IconButton>
        </div>
        <p className="text-center text-xs text-muted">
          El tiempo sigue contando aunque cierres la app. Al terminar se suma a la tarea.
        </p>
      </div>
    </Modal>
  )
}
