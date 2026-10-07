import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { SubjectSelect } from '@/features/tasks/Tasks'
import { deleteSession, saveSession } from '@/lib/actions'
import { newId } from '@/lib/id'
import { useData } from '@/lib/store'
import { SLOT_TIMES, type Session, type SessionKind, type Slot } from '@/lib/types'

export function newSession(date: string, slot: Slot): Session {
  return { id: newId('x'), date, slot, kind: 'class', subjectId: null, modified: true }
}

const KIND_LABEL: Record<SessionKind, string> = { class: 'Clase', event: 'Evento', holiday: 'Festivo' }

export function SessionEditor({ session, isNew, onClose }: { session: Session; isNew?: boolean; onClose: () => void }) {
  const subjects = useData((d) => d.subjects)
  const [d, setD] = useState<Session>(session)
  const set = <K extends keyof Session>(k: K, v: Session[K]) => setD((x) => ({ ...x, [k]: v }))
  const valid = d.kind === 'class' ? Boolean(d.subjectId) : Boolean(d.title?.trim() || d.subjectId)

  const save = () => {
    const changed = JSON.stringify({ ...d, modified: undefined }) !== JSON.stringify({ ...session, modified: undefined })
    saveSession({ ...d, title: d.title?.trim() || undefined, modified: d.modified || changed })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nueva sesión' : 'Editar sesión'}
      footer={
        <>
          {!isNew && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600"
              onClick={() => {
                deleteSession(session)
                onClose()
              }}
            >
              <Trash2 className="size-4" /> Eliminar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!valid} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tipo">
          <Select
            value={d.kind}
            onChange={(e) => {
              const kind = e.target.value as SessionKind
              setD((x) => ({ ...x, kind, slot: kind === 'holiday' ? 'all' : x.slot, title: kind === 'holiday' && !x.title ? 'Festivo' : x.title }))
            }}
          >
            {(Object.keys(KIND_LABEL) as SessionKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fecha">
          <Input type="date" value={d.date} onChange={(e) => e.target.value && set('date', e.target.value)} />
        </Field>
        {d.kind !== 'holiday' && (
          <Field label="Asignatura" className="col-span-2">
            <SubjectSelect value={d.subjectId ?? null} onChange={(v) => set('subjectId', v)} subjects={subjects} allowNone={d.kind !== 'class'} />
          </Field>
        )}
        <Field label="Franja" className="col-span-2 sm:col-span-1">
          <Select value={String(d.slot)} onChange={(e) => set('slot', e.target.value === 'all' ? 'all' : (Number(e.target.value) as 0 | 1))}>
            <option value="0">
              {SLOT_TIMES[0].start} – {SLOT_TIMES[0].end}
            </option>
            <option value="1">
              {SLOT_TIMES[1].start} – {SLOT_TIMES[1].end}
            </option>
            <option value="all">Todo el día</option>
          </Select>
        </Field>
        {d.kind === 'class' ? (
          <Field label="Profesor/a" className="col-span-2 sm:col-span-1">
            <Input value={d.teacher ?? ''} onChange={(e) => set('teacher', e.target.value)} />
          </Field>
        ) : (
          <Field label="Título" className="col-span-2 sm:col-span-1">
            <Input value={d.title ?? ''} onChange={(e) => set('title', e.target.value)} />
          </Field>
        )}
        <Field label="Nota" className="col-span-2">
          <Textarea value={d.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder="Aula, enlace, cambio avisado por el profesor…" />
        </Field>
        {session.modified && !isNew && (
          <p className="col-span-2 text-xs text-amber-700 dark:text-amber-400">Esta sesión se ha modificado respecto al horario original.</p>
        )}
      </div>
    </Modal>
  )
}
