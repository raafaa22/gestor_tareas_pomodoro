import { Bell, CalendarDays, Cloud, Download, HardDrive, LogOut, RefreshCw, Timer } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button, Card, cx, Input, PageHeader } from '@/components/ui'
import { logout, useAuth } from '@/features/auth/AuthGate'
import { disconnectCalendar, gcalConfigured, getToken, hasValidToken } from '@/features/gcal/gcal'
import { needsCalendar, saveSettings, syncPending } from '@/lib/actions'
import { appBuild, cloudEnabled } from '@/lib/env'
import { fmt } from '@/lib/dates'
import { useData } from '@/lib/store'
import { toast } from '@/lib/toast'
import type { Settings } from '@/lib/types'

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="text-brand-600 dark:text-brand-300">{icon}</span>
        <h2 className="font-semibold">{title}</h2>
      </div>
      <div className="flex flex-col gap-4 p-4">{children}</div>
    </Card>
  )
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition', checked ? 'bg-brand-600' : 'bg-line')}
      >
        <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  )
}

function NumberSetting({ label, k, min, max, suffix }: { label: string; k: keyof Settings; min: number; max: number; suffix: string }) {
  const value = useData((d) => d.settings[k]) as number
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <Input
          type="number"
          min={min}
          max={max}
          className="w-20 text-center"
          defaultValue={value}
          key={value}
          onBlur={(e) => {
            const n = Math.round(Number(e.target.value))
            if (n >= min && n <= max && n !== value) saveSettings({ [k]: n })
          }}
        />
        <span className="w-8 text-xs text-muted">{suffix}</span>
      </span>
    </label>
  )
}

export default function SettingsPage() {
  const settings = useData((d) => d.settings)
  const tasks = useData((d) => d.tasks)
  const user = useAuth((s) => s.user)
  const pending = tasks.filter((t) => needsCalendar(t)).length
  const [connected, setConnected] = useState(hasValidToken())
  const [busy, setBusy] = useState(false)
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied')

  const toggleDay = (d: number) => {
    const cur = settings.reminderDaysBefore
    saveSettings({ reminderDaysBefore: cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b) })
  }

  const exportData = () => {
    const { subjects, tasks, sessions, focus, settings } = useData.getState()
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), subjects, tasks, sessions, focus, settings }, null, 2)], {
      type: 'application/json',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `master-tareas-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section icon={cloudEnabled ? <Cloud className="size-5" /> : <HardDrive className="size-5" />} title="Sincronización">
          {cloudEnabled ? (
            <>
              <p className="text-sm">
                Sincronizado en la nube con <span className="font-semibold">{user?.email}</span>. Funciona sin conexión y se sincroniza al
                volver.
              </p>
              <Button variant="secondary" className="self-start" onClick={() => logout()}>
                <LogOut className="size-4" /> Cerrar sesión en este dispositivo
              </Button>
            </>
          ) : (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Modo local: los datos solo se guardan en este navegador. Configura Firebase (.env.local) para sincronizar entre dispositivos.
            </p>
          )}
        </Section>

        <Section icon={<CalendarDays className="size-5" />} title="Google Calendar">
          {!gcalConfigured ? (
            <p className="text-sm text-muted">Falta configurar VITE_GOOGLE_CLIENT_ID.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cx('size-2 rounded-full', connected ? 'bg-emerald-500' : 'bg-line')} />
                <span className="text-sm">{connected ? 'Conectado en este dispositivo' : 'Sin conectar en este dispositivo'}</span>
                <div className="ml-auto flex gap-2">
                  {connected ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        disconnectCalendar()
                        setConnected(false)
                      }}
                    >
                      Desconectar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true)
                        try {
                          await getToken()
                          setConnected(true)
                          toast.success('Google Calendar conectado')
                        } catch (e) {
                          toast.error(`No se pudo conectar: ${(e as Error).message}`)
                        } finally {
                          setBusy(false)
                        }
                      }}
                    >
                      Conectar
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted">Las tareas con fecha se añaden automáticamente a tu Google Calendar.</p>
              <div>
                <p className="mb-2 text-sm font-medium">Recordatorios</p>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 7].map((d) => (
                    <button
                      key={d}
                      onClick={() => toggleDay(d)}
                      className={cx(
                        'cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition',
                        settings.reminderDaysBefore.includes(d) ? 'border-transparent bg-brand-600 text-white' : 'border-line text-muted',
                      )}
                    >
                      {d === 1 ? '1 día antes' : `${d} días antes`}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  A las 9:00 en tareas sin hora. Con hora, además 2 h antes. Se aplica al crear o editar cada tarea.
                </p>
              </div>
              {pending > 0 && (
                <Button
                  variant="soft"
                  className="self-start"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    await syncPending()
                    setConnected(hasValidToken())
                    setBusy(false)
                  }}
                >
                  <RefreshCw className={cx('size-4', busy && 'animate-spin')} /> Sincronizar {pending} pendiente{pending === 1 ? '' : 's'}
                </Button>
              )}
            </>
          )}
        </Section>

        <Section icon={<Timer className="size-5" />} title="Pomodoro">
          <NumberSetting label="Foco" k="focusMin" min={5} max={90} suffix="min" />
          <NumberSetting label="Descanso corto" k="shortBreakMin" min={1} max={30} suffix="min" />
          <NumberSetting label="Descanso largo" k="longBreakMin" min={5} max={60} suffix="min" />
          <NumberSetting label="Descanso largo cada" k="longEvery" min={2} max={8} suffix="🍅" />
          <Toggle checked={settings.autoStartBreaks} onChange={(v) => saveSettings({ autoStartBreaks: v })} label="Empezar descansos automáticamente" />
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Bell className="size-4 text-muted" /> Notificaciones
            </span>
            {notif === 'granted' ? (
              <span className="text-sm text-emerald-600">Activadas</span>
            ) : notif === 'denied' ? (
              <span className="text-right text-xs text-muted">Bloqueadas en el navegador</span>
            ) : (
              <Button size="sm" variant="soft" onClick={async () => setNotif(await Notification.requestPermission())}>
                Activar
              </Button>
            )}
          </div>
        </Section>

        <Section icon={<Download className="size-5" />} title="Datos">
          <p className="text-sm text-muted">Descarga una copia de seguridad de asignaturas, tareas, horario, tiempo dedicado y ajustes.</p>
          <Button variant="secondary" className="self-start" onClick={exportData}>
            <Download className="size-4" /> Exportar JSON
          </Button>
          <p className="text-xs text-muted">Versión publicada el {fmt(new Date(appBuild), "d MMM yyyy, HH:mm")}</p>
        </Section>
      </div>
    </>
  )
}
