import { AlertTriangle, CheckCircle2, ClipboardList, Pencil, Plus, Trash2, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge, Button, Card, cx, EmptyState, Input, Textarea } from '@/components/ui'
import { patchSubject } from '@/lib/actions'
import { summarize } from '@/lib/grading'
import { newId } from '@/lib/id'
import type { CriteriaGroup, Criterion, Subject } from '@/lib/types'

const fmtN = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 })

export function GradingPanel({ subject }: { subject: Subject }) {
  const [editing, setEditing] = useState(false)
  const sum = summarize(subject)
  const hasCriteria = subject.criteria.length > 0

  const setCriteria = (criteria: Criterion[]) => patchSubject(subject.id, { criteria })
  const setGrade = (id: string, grade: number | null) =>
    setCriteria(subject.criteria.map((c) => (c.id === id ? { ...c, grade } : c)))

  if (editing) return <CriteriaEditor subject={subject} onDone={() => setEditing(false)} />

  return (
    <div className="flex flex-col gap-5">
      {hasCriteria ? (
        <>
          <SummaryCard subject={subject} />
          <Card>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h3 className="font-semibold">Criterios</h3>
              <Button size="sm" variant="soft" onClick={() => setEditing(true)}>
                <Pencil className="size-3.5" /> Editar criterios
              </Button>
            </div>
            <CriteriaTable subject={subject} onGrade={setGrade} />
            {sum.totalWeight !== 100 && (
              <p className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-4" /> Los pesos suman {fmtN(sum.totalWeight)} % (no 100 %). Las notas se escalan
                proporcionalmente.
              </p>
            )}
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState icon={<ClipboardList className="size-6" />} title="Sin criterios de evaluación todavía">
            <p>Añádelos cuando la asignatura los publique.</p>
            <Button className="mt-4" onClick={() => setEditing(true)}>
              <Plus className="size-4" /> Añadir criterios
            </Button>
          </EmptyState>
        </Card>
      )}
      <NotesCard subject={subject} />
    </div>
  )
}

function SummaryCard({ subject }: { subject: Subject }) {
  const s = summarize(subject)
  const pct = Math.min(100, s.earned)
  const pendingPct = Math.max(0, Math.min(100 - pct, s.maxPossible * 10 - pct))
  const passed = s.earned >= 50 && s.groups.every((g) => !g.mustPass || g.passed) && s.missingRequired.length === 0

  return (
    <Card className="p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Nota acumulada" value={`${fmtN(s.earned / 10)}`} suffix="/ 10" accent />
        <Stat label="Media de lo evaluado" value={s.currentAvg != null ? fmtN(s.currentAvg) : '—'} suffix={s.currentAvg != null ? '/ 10' : ''} />
        <Stat label="Máximo alcanzable" value={fmtN(s.maxPossible)} suffix="/ 10" />
      </div>

      <div className="mt-4">
        <div className="relative h-3 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: subject.color }} />
          <div
            className="absolute inset-y-0 rounded-r-full opacity-25"
            style={{ left: `${pct}%`, width: `${pendingPct}%`, background: subject.color }}
          />
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-ink/40" title="Aprobado (5)" />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-muted">
          <span>{fmtN(s.gradedWeight)} % evaluado</span>
          <span>5</span>
          <span>10</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {passed ? (
          <Badge className="bg-emerald-50 py-1 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle2 className="size-3.5" /> Aprobado asegurado
          </Badge>
        ) : s.neededForPass != null ? (
          <Badge
            className={cx(
              'py-1',
              s.neededForPass > 10
                ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                : 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
            )}
          >
            {s.neededForPass > 10
              ? 'Ya no se puede llegar al 5 con lo pendiente'
              : `Necesitas ${fmtN(s.neededForPass)} de media en lo pendiente para el 5`}
          </Badge>
        ) : null}
        {s.groups
          .filter((g) => g.mustPass)
          .map((g) => (
            <Badge
              key={g.name}
              className={cx(
                'py-1',
                g.passed === true
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : g.passed === false
                    ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                    : 'bg-surface-2 text-muted ring-1 ring-line',
              )}
            >
              {g.passed === true ? <CheckCircle2 className="size-3.5" /> : g.passed === false ? <XCircle className="size-3.5" /> : null}
              {g.name}: {fmtN(g.earned)} / {fmtN(g.weight)} (mín. {fmtN(g.weight / 2)})
            </Badge>
          ))}
        {s.missingRequired.length > 0 && (
          <Badge className="bg-amber-50 py-1 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <AlertTriangle className="size-3.5" /> {s.missingRequired.length} obligatorio{s.missingRequired.length > 1 ? 's' : ''} sin aprobar
          </Badge>
        )}
      </div>
    </Card>
  )
}

function Stat({ label, value, suffix, accent }: { label: string; value: string; suffix?: string; accent?: boolean }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cx('mt-0.5 text-3xl font-bold tabular-nums tracking-tight', accent && 'text-brand-600 dark:text-brand-300')}>
        {value} <span className="text-base font-medium text-muted">{suffix}</span>
      </p>
    </div>
  )
}

function CriteriaTable({ subject, onGrade }: { subject: Subject; onGrade: (id: string, g: number | null) => void }) {
  const groups = subject.criteriaGroups ?? []
  const sections: { group?: CriteriaGroup; items: Criterion[] }[] = groups.length
    ? [
        ...groups.map((g) => ({ group: g, items: subject.criteria.filter((c) => c.group === g.name) })),
        { items: subject.criteria.filter((c) => !c.group || !groups.some((g) => g.name === c.group)) },
      ].filter((s) => s.items.length)
    : [{ items: subject.criteria }]

  return (
    <div className="divide-y divide-line">
      {sections.map((sec, i) => (
        <div key={sec.group?.name ?? `none-${i}`}>
          {sec.group && (
            <div className="flex items-center gap-2 bg-surface-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {sec.group.name}
              {sec.group.label ? ` · ${sec.group.label}` : ''}
              {sec.group.mustPass && <Badge className="bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">Hay que aprobarla</Badge>}
            </div>
          )}
          {sec.items.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {c.name}
                  {c.required && <Badge className="ml-2 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Obligatorio</Badge>}
                </p>
                {c.detail && <p className="mt-0.5 text-xs text-muted">{c.detail}</p>}
              </div>
              <span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums text-muted">{fmtN(c.weight)}%</span>
              <GradeInput value={c.grade ?? null} onCommit={(g) => onGrade(c.id, g)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function GradeInput({ value, onCommit }: { value: number | null; onCommit: (v: number | null) => void }) {
  const [v, setV] = useState(value == null ? '' : String(value))
  useEffect(() => setV(value == null ? '' : String(value)), [value])
  const commit = () => {
    const t = v.replace(',', '.').trim()
    const n = t === '' ? null : Math.max(0, Math.min(10, Number(t)))
    if (n !== null && Number.isNaN(n)) return setV(value == null ? '' : String(value))
    if (n !== value) onCommit(n)
  }
  return (
    <Input
      inputMode="decimal"
      aria-label="Nota"
      placeholder="–"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className="h-9 w-16 shrink-0 text-center font-semibold tabular-nums"
    />
  )
}

function NotesCard({ subject }: { subject: Subject }) {
  const [v, setV] = useState(subject.evalNotes ?? '')
  useEffect(() => setV(subject.evalNotes ?? ''), [subject.evalNotes])
  return (
    <Card className="p-4">
      <h3 className="mb-2 font-semibold">Notas sobre la evaluación</h3>
      <Textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => v !== (subject.evalNotes ?? '') && patchSubject(subject.id, { evalNotes: v })}
        placeholder="Modalidad, requisitos, fechas de entrega, contacto de profesores…"
      />
    </Card>
  )
}

function CriteriaEditor({ subject, onDone }: { subject: Subject; onDone: () => void }) {
  const [items, setItems] = useState<Criterion[]>(subject.criteria)
  const [groups, setGroups] = useState<CriteriaGroup[]>(subject.criteriaGroups ?? [])
  const total = items.reduce((a, c) => a + (Number(c.weight) || 0), 0)
  const upd = (id: string, patch: Partial<Criterion>) => setItems((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  const save = () => {
    const names = new Set(groups.map((g) => g.name))
    patchSubject(subject.id, {
      criteria: items
        .filter((c) => c.name.trim())
        .map((c) => ({ ...c, name: c.name.trim(), weight: Number(c.weight) || 0, group: c.group && names.has(c.group) ? c.group : undefined })),
      criteriaGroups: groups.filter((g) => g.name.trim()),
    })
    onDone()
  }

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="font-semibold">Editar criterios</h3>
        <span className={cx('text-sm font-semibold tabular-nums', total === 100 ? 'text-emerald-600' : 'text-amber-600')}>Total: {fmtN(total)} %</span>
      </div>

      <div className="flex flex-col gap-3 p-4">
        {items.map((c) => (
          <div key={c.id} className="grid grid-cols-12 gap-2 rounded-xl border border-line p-3">
            <Input className="col-span-12 sm:col-span-7" placeholder="Criterio" value={c.name} onChange={(e) => upd(c.id, { name: e.target.value })} />
            <div className="col-span-4 flex items-center gap-1 sm:col-span-2">
              <Input type="number" min={0} step="any" value={c.weight} onChange={(e) => upd(c.id, { weight: e.target.value === '' ? 0 : Number(e.target.value) })} />
              <span className="text-sm text-muted">%</span>
            </div>
            <select
              className="col-span-5 h-10 rounded-xl border border-line bg-surface px-2 text-sm sm:col-span-2"
              value={c.group ?? ''}
              onChange={(e) => upd(c.id, { group: e.target.value || undefined })}
              aria-label="Parte"
            >
              <option value="">Sin parte</option>
              {groups.filter((g) => g.name.trim()).map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              className="col-span-3 flex cursor-pointer items-center justify-center rounded-xl text-muted hover:bg-red-50 hover:text-red-600 sm:col-span-1 dark:hover:bg-red-500/10"
              onClick={() => setItems((l) => l.filter((x) => x.id !== c.id))}
              aria-label="Eliminar criterio"
            >
              <Trash2 className="size-4" />
            </button>
            <Input className="col-span-12 sm:col-span-9" placeholder="Detalle (opcional)" value={c.detail ?? ''} onChange={(e) => upd(c.id, { detail: e.target.value })} />
            <label className="col-span-12 flex items-center gap-2 text-sm sm:col-span-3">
              <input type="checkbox" className="size-4 accent-brand-600" checked={!!c.required} onChange={(e) => upd(c.id, { required: e.target.checked })} />
              Obligatorio
            </label>
          </div>
        ))}
        <Button variant="secondary" onClick={() => setItems((l) => [...l, { id: newId('c'), name: '', weight: 0, grade: null }])}>
          <Plus className="size-4" /> Añadir criterio
        </Button>

        <div className="mt-2 rounded-xl bg-surface-2 p-3">
          <p className="mb-1 text-sm font-semibold">Partes (opcional)</p>
          <p className="mb-3 text-xs text-muted">Útil si hay que aprobar partes por separado (p. ej. MI e I en MII).</p>
          <div className="flex flex-col gap-2">
            {groups.map((g, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <Input className="w-24" placeholder="Código" value={g.name} onChange={(e) => setGroups((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <Input className="min-w-40 flex-1" placeholder="Nombre" value={g.label ?? ''} onChange={(e) => setGroups((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={g.mustPass} onChange={(e) => setGroups((l) => l.map((x, j) => (j === i ? { ...x, mustPass: e.target.checked } : x)))} />
                  Aprobar por separado
                </label>
                <button className="cursor-pointer p-2 text-muted hover:text-red-600" onClick={() => setGroups((l) => l.filter((_, j) => j !== i))} aria-label="Eliminar parte">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setGroups((l) => [...l, { name: '', mustPass: true }])}>
              <Plus className="size-4" /> Añadir parte
            </Button>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-line px-4 py-3">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button onClick={save}>Guardar criterios</Button>
      </div>
    </Card>
  )
}
