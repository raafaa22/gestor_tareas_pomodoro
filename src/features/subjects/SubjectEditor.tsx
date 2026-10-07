import { Check, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { deleteSubject, saveSubject } from '@/lib/actions'
import { newId } from '@/lib/id'
import { useData } from '@/lib/store'
import type { Subject } from '@/lib/types'

export const PALETTE = [
  '#2563eb', '#3b82f6', '#0ea5e9', '#0891b2', '#14b8a6', '#10b981', '#65a30d', '#f59e0b',
  '#f97316', '#e11d48', '#ec4899', '#a855f7', '#8b5cf6', '#6366f1', '#475569',
]

export function emptySubject(order: number): Subject {
  return { id: newId('s'), code: '', name: '', color: PALETTE[order % PALETTE.length], semester: 1, order, criteria: [] }
}

export function SubjectEditor({ subject, isNew, onClose }: { subject: Subject; isNew?: boolean; onClose: () => void }) {
  const [d, setD] = useState(subject)
  const [confirm, setConfirm] = useState(false)
  const nav = useNavigate()
  const taskCount = useData((s) => s.tasks.filter((t) => t.subjectId === subject.id).length)
  const valid = d.code.trim() && d.name.trim()

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'Nueva asignatura' : 'Editar asignatura'}
      footer={
        <>
          {!isNew &&
            (confirm ? (
              <Button
                variant="danger"
                className="mr-auto"
                onClick={() => {
                  deleteSubject(subject)
                  onClose()
                  nav('/asignaturas')
                }}
              >
                Confirmar borrado
              </Button>
            ) : (
              <Button variant="ghost" className="mr-auto text-red-600" onClick={() => setConfirm(true)}>
                <Trash2 className="size-4" /> Eliminar
              </Button>
            ))}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              saveSubject({ ...d, code: d.code.trim().toUpperCase(), name: d.name.trim() })
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-4">
        <Field label="Código">
          <Input value={d.code} onChange={(e) => setD({ ...d, code: e.target.value })} placeholder="FIGV" />
        </Field>
        <Field label="Nombre" className="col-span-2">
          <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <Field label="Cuatrimestre" className="col-span-3 sm:col-span-1">
          <Select value={d.semester} onChange={(e) => setD({ ...d, semester: Number(e.target.value) as Subject['semester'] })}>
            <option value={1}>1º</option>
            <option value={2}>2º</option>
            <option value={0}>Otros</option>
          </Select>
        </Field>
        <Field label="Color" className="col-span-3 sm:col-span-2">
          <div className="flex flex-wrap gap-2">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => setD({ ...d, color: c })}
                className="flex size-7 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition hover:scale-110"
                style={{ background: c, boxShadow: d.color === c ? `0 0 0 2px var(--surface), 0 0 0 4px ${c}` : undefined }}
              >
                {d.color === c && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Field>
        {!isNew && (
          <label className="col-span-3 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-brand-600" checked={!!d.archived} onChange={(e) => setD({ ...d, archived: e.target.checked })} />
            Archivada (se oculta de los selectores)
          </label>
        )}
        {confirm && (
          <p className="col-span-3 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            Se borrarán la asignatura, sus criterios y sus clases del horario. Sus {taskCount} tareas se conservarán sin asignatura.
          </p>
        )}
      </div>
    </Modal>
  )
}
