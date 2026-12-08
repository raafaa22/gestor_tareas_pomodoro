import { BookOpen, CalendarClock, CalendarDays, CalendarRange, CheckCircle2, Home, Info, Loader2, Settings, X, XCircle } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { cx } from '@/components/ui'
import { PomodoroDock } from '@/features/pomodoro/Pomodoro'
import { gcalConfigured } from '@/features/gcal/gcal'
import { needsCalendar, syncPending } from '@/lib/actions'
import { hasValidToken } from '@/features/gcal/gcal'
import { cloudEnabled } from '@/lib/env'
import { useData, useReady } from '@/lib/store'
import { useToasts } from '@/lib/toast'

const NAV = [
  { to: '/', label: 'Hoy', icon: Home, end: true },
  { to: '/asignaturas', label: 'Asignaturas', icon: BookOpen },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/horario', label: 'Horario', icon: CalendarRange },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

let askedOnClick = false

/** Envía solo a Google Calendar lo pendiente (montado una única vez). */
function CalendarAutoSync() {
  const pending = useData((d) => d.tasks.filter((t) => needsCalendar(t)).length)
  useEffect(() => {
    if (!gcalConfigured || pending === 0) return
    if (hasValidToken()) {
      void syncPending()
      return
    }
    // Sin permiso vigente: se pide con el primer clic en la app (los navegadores solo dejan abrir
    // la ventana de Google dentro de un clic), una vez por sesión.
    if (askedOnClick) return
    const onFirstClick = () => {
      askedOnClick = true
      void syncPending()
    }
    document.addEventListener('pointerup', onFirstClick, { once: true, capture: true })
    return () => document.removeEventListener('pointerup', onFirstClick, { capture: true })
  }, [pending])
  return null
}

function CalendarPending({ compact }: { compact?: boolean }) {
  const pending = useData((d) => d.tasks.filter((t) => needsCalendar(t)).length)
  const [busy, setBusy] = useState(false)
  if (!gcalConfigured || pending === 0) return null
  return (
    <button
      onClick={async () => {
        setBusy(true)
        await syncPending()
        setBusy(false)
      }}
      disabled={busy}
      title="Enviar cambios a Google Calendar"
      className={cx(
        'flex cursor-pointer items-center gap-2 rounded-xl bg-amber-50 text-amber-800 transition hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300',
        compact ? 'h-9 px-2.5 text-xs font-semibold' : 'w-full px-3 py-2.5 text-sm font-medium',
      )}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <CalendarClock className="size-4" />}
      {compact ? pending : `Sincronizar Calendar (${pending})`}
    </button>
  )
}

function Toaster() {
  const { toasts, dismiss } = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 lg:top-auto lg:right-6 lg:bottom-24 lg:left-auto lg:items-end">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-pop-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm shadow-pop"
        >
          {t.kind === 'success' ? (
            <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
          ) : t.kind === 'error' ? (
            <XCircle className="size-5 shrink-0 text-red-500" />
          ) : (
            <Info className="size-5 shrink-0 text-brand-500" />
          )}
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              className="cursor-pointer font-semibold text-brand-600 hover:underline dark:text-brand-300"
              onClick={() => {
                t.action!.run()
                dismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
          <button aria-label="Cerrar" className="cursor-pointer text-muted hover:text-ink" onClick={() => dismiss(t.id)}>
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const ready = useReady()
  return (
    <div className="min-h-dvh">
      {/* Barra lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
          <div>
            <p className="font-bold leading-tight">Máster</p>
            <p className="text-xs text-muted">Tareas · Pomodoro</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-muted hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <n.icon className="size-5" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <CalendarPending />
          {!cloudEnabled && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              Modo local (sin sincronizar)
            </p>
          )}
        </div>
      </aside>

      {/* Cabecera (móvil) */}
      <header className="pt-safe sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <img src="/favicon.svg" alt="" className="size-8 rounded-lg" />
          <p className="font-bold">Máster</p>
          <div className="ml-auto">
            <CalendarPending compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-40 sm:px-6 lg:pt-8 lg:pb-16 lg:pl-72 lg:pr-8 xl:max-w-none xl:pr-12 2xl:pl-80">
        <div className="mx-auto max-w-6xl">
          {ready ? (
            children
          ) : (
            <div className="flex h-[60dvh] items-center justify-center">
              <Loader2 className="size-7 animate-spin text-brand-600" />
            </div>
          )}
        </div>
      </main>

      {/* Barra inferior (móvil) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur lg:hidden">
        <div className="grid h-16 grid-cols-5">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx(
                  'flex min-w-0 flex-col items-center justify-center gap-1 text-[10px] font-medium transition sm:text-[11px]',
                  isActive ? 'text-brand-600 dark:text-brand-300' : 'text-muted',
                )
              }
            >
              <n.icon className="size-[22px]" />
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <CalendarAutoSync />
      <PomodoroDock />
      <Toaster />
    </div>
  )
}
