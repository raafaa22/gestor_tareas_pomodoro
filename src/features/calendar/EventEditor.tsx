import { addDays, format, parseISO } from 'date-fns'
import { ExternalLink, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Input, Modal, Textarea } from '@/components/ui'
import { useGEvents } from '@/features/gcal/events'
import type { EventInput, GEvent } from '@/features/gcal/gcal'

function toInput(ev: GEvent | null, date: string): EventInput {
  if (!ev) return { title: '', allDay: true, date, endDate: date, startTime: '10:00', endTime: '11:00' }
  if (ev.allDay) {
    const last = format(addDays(parseISO(ev.end || ev.start), -1), 'yyyy-MM-dd')
    return {
      title: ev.title,
      allDay: true,
      date: ev.start,
      endDate: last < ev.start ? ev.start : last,
      startTime: '10:00',
      endTime: '11:00',
      location: ev.location,
      description: ev.description,
    }
  }
  const s = new Date(ev.start)
  const e = new Date(ev.end)
  return {
    title: ev.title,
    allDay: false,
    date: format(s, 'yyyy-MM-dd'),
    endDate: format(s, 'yyyy-MM-dd'),
    startTime: format(s, 'HH:mm'),
    endTime: format(e, 'HH:mm'),
    location: ev.location,
    description: ev.description,
  }
}

export function EventEditor({ event, date, onClose }: { event: GEvent | null; date: string; onClose: () => void }) {
  const [d, setD] = useState<EventInput>(() => toInput(event, date))
  const [busy, setBusy] = useState(false)
  const { save, remove } = useGEvents()
  const set = <K extends keyof EventInput>(k: K, v: EventInput[K]) => setD((x) => ({ ...x, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title={event ? 'Evento de Google Calendar' : 'Nuevo evento en Google Calendar'}
      footer={
        <>
          {event && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                await remove(event)
                onClose()
              }}
            >
              <Trash2 className="size-4" /> Eliminar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={busy || !d.title.trim()}
            onClick={async () => {
              setBusy(true)
              const ok = await save(event?.id ?? null, { ...d, title: d.title.trim() })
              setBusy(false)
              if (ok) onClose()
            }}
          >
            {busy ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Título" className="col-span-2">
          <Input autoFocus={!event} value={d.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand-600" checked={d.allDay} onChange={(e) => set('allDay', e.target.checked)} />
          Todo el día
        </label>
        <Field label={d.allDay ? 'Desde' : 'Fecha'}>
          <Input
            type="date"
            value={d.date}
            onChange={(e) =>
              e.target.value && setD((x) => ({ ...x, date: e.target.value, endDate: (x.endDate ?? '') < e.target.value ? e.target.value : x.endDate }))
            }
          />
        </Field>
        {d.allDay ? (
          <Field label="Hasta">
            <Input type="date" min={d.date} value={d.endDate ?? d.date} onChange={(e) => e.target.value && set('endDate', e.target.value)} />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Inicio">
              <Input type="time" value={d.startTime ?? ''} onChange={(e) => set('startTime', e.target.value)} />
            </Field>
            <Field label="Fin">
              <Input type="time" value={d.endTime ?? ''} onChange={(e) => set('endTime', e.target.value)} />
            </Field>
          </div>
        )}
        <Field label="Lugar" className="col-span-2">
          <Input value={d.location ?? ''} onChange={(e) => set('location', e.target.value)} />
        </Field>
        <Field label="Descripción" className="col-span-2">
          <Textarea value={d.description ?? ''} onChange={(e) => set('description', e.target.value)} />
        </Field>
        {event?.recurring && (
          <p className="col-span-2 text-xs text-amber-700 dark:text-amber-400">
            Es un evento periódico: los cambios solo afectan a esta repetición.
          </p>
        )}
        {event?.htmlLink && (
          <a
            href={event.htmlLink}
            target="_blank"
            rel="noreferrer"
            className="col-span-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
          >
            <ExternalLink className="size-4" /> Abrir en Google Calendar
          </a>
        )}
      </div>
    </Modal>
  )
}
