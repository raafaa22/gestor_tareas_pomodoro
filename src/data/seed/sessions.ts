import type { Session, Task } from '@/lib/types'

// Transcripción de horario-mds-26-27-comun.pdf (actualizado 18-nov-26)
// y horario-mds-26-27-iot.pdf (actualizado 6-jul-26).
// Franja 0 = 16:00–18:30, franja 1 = 18:30–21:00.

type C = [date: string, slot: 0 | 1, code: string, teacher: string, note?: string]

const classes: C[] = [
  // ── Semana 5-oct ──
  ['2026-10-06', 0, 'DS', 'j.l.garrido'],
  ['2026-10-06', 1, 'FIGV', 'j.c.torres'],
  ['2026-10-07', 0, 'IS', 'k.benghazi'],
  ['2026-10-08', 0, 'FIGV', 'j.c.torres'],
  ['2026-10-08', 1, 'MII', 'g.arroyo'],
  // ── Semana 12-oct ──
  ['2026-10-13', 0, 'DS', 'j.l.garrido'],
  ['2026-10-13', 1, 'FIGV', 'j.c.torres'],
  ['2026-10-14', 1, 'IS', 'k.benghazi'],
  ['2026-10-15', 0, 'FIGV', 'j.c.torres'],
  ['2026-10-15', 1, 'MII', 'g.arroyo'],
  // ── Semana 19-oct ──
  ['2026-10-20', 0, 'FIGV', 'j.c.torres'],
  ['2026-10-20', 1, 'DS', 'j.l.garrido'],
  ['2026-10-21', 0, 'IS', 'k.benghazi'],
  ['2026-10-21', 1, 'MII', 'f.j.melero'],
  ['2026-10-22', 0, 'FIGV', 'j.c.torres'],
  ['2026-10-22', 1, 'MII', 'g.arroyo'],
  // ── Semana 26-oct ──
  ['2026-10-27', 0, 'DS', 'j.a.holgado'],
  ['2026-10-27', 1, 'FIGV', 'l.lopez'],
  ['2026-10-28', 1, 'MII', 'f.j.melero'],
  ['2026-10-29', 0, 'FIGV', 'l.lopez'],
  ['2026-10-29', 1, 'MII', 'g.arroyo'],
  // ── Semana 2-nov ──
  ['2026-11-03', 1, 'FIGV', 'l.lopez'],
  ['2026-11-04', 0, 'IS', 'a.zafra'],
  ['2026-11-04', 1, 'MII', 'f.j.melero'],
  // ── Semana 9-nov ──
  ['2026-11-10', 0, 'DS', 'j.a.holgado'],
  ['2026-11-10', 1, 'IS', 'a.zafra'],
  ['2026-11-11', 0, 'IS', 'a.zafra'],
  ['2026-11-11', 1, 'MII', 'f.j.melero'],
  ['2026-11-12', 1, 'DS', 'j.a.holgado'],
  // ── Semana 16-nov ──
  ['2026-11-16', 0, 'DS', 'm.oltra', 'Taller'],
  ['2026-11-17', 0, 'DS', 'n.afonso'],
  ['2026-11-18', 0, 'DS', 'n.afonso'],
  ['2026-11-19', 0, 'DS', 'n.afonso'],
  ['2026-11-20', 0, 'DS', 'n.afonso'],
  // ── Semana 23-nov ──
  ['2026-11-26', 0, 'IS', 'a.ruiz'],
  ['2026-11-26', 1, 'IS', 'a.ruiz'],
  ['2026-11-27', 0, 'IS', 'a.ruiz'],
  // ── Semana 30-nov ──
  ['2026-11-30', 0, 'IIOT', 'j.a.holgado'],
  ['2026-11-30', 1, 'EVRVAM', 'a.leon'],
  ['2026-12-01', 0, 'GPGPU', 'j.m.mantas'],
  ['2026-12-01', 1, 'GPGPU', 'j.m.mantas'],
  ['2026-12-03', 0, 'DSSS', 'm.hornos'],
  ['2026-12-03', 1, 'DSSS', 'c.rodriguez'],
  // ── Semana 7-dic ──
  ['2026-12-09', 0, 'GPGPU', 'j.m.mantas'],
  ['2026-12-09', 1, 'GPGPU', 'j.m.mantas'],
  ['2026-12-10', 0, 'DSSS', 'm.hornos'],
  ['2026-12-10', 1, 'DSSS', 'c.rodriguez'],
  // ── Semana 14-dic ──
  ['2026-12-14', 0, 'IIOT', 'j.a.holgado'],
  ['2026-12-14', 1, 'EVRVAM', 'a.leon'],
  ['2026-12-15', 0, 'GPGPU', 'j.m.mantas'],
  ['2026-12-15', 1, 'GPGPU', 'j.m.mantas'],
  ['2026-12-16', 0, 'IIOT', 'j.a.holgado'],
  ['2026-12-17', 0, 'DSSS', 'm.hornos'],
  ['2026-12-17', 1, 'DSSS', 'c.rodriguez'],
  // ── Semana 11-ene ──
  ['2027-01-11', 0, 'EVRVAM', 'a.leon'],
  ['2027-01-11', 1, 'IIOT', 'j.a.holgado'],
  ['2027-01-13', 0, 'EVRVAM', 'a.leon'],
  ['2027-01-13', 1, 'IIOT', 'j.a.holgado'],
  // ── Semana 18-ene ──
  ['2027-01-18', 0, 'EVRVAM', 'a.leon'],
  ['2027-01-18', 1, 'IIOT', 'j.a.holgado'],
  ['2027-01-20', 0, 'EVRVAM', 'a.leon'],
  ['2027-01-21', 0, 'GPGPU', 'm.lileeng'],
  ['2027-01-21', 1, 'GPGPU', 'm.lileeng'],
  ['2027-01-22', 0, 'GPGPU', 'm.lileeng'],
  // ── Semana 25-ene ──
  ['2027-01-25', 0, 'IIOT', 'p.pico'],
  ['2027-01-25', 1, 'DSSS', 'f.benitez'],
  ['2027-01-26', 0, 'IIOT', 'p.pico'],
  ['2027-01-26', 1, 'DSSS', 'f.benitez'],
  ['2027-01-27', 0, 'IIOT', 'p.pico'],
  ['2027-01-27', 1, 'DSSS', 'f.benitez'],
  ['2027-01-28', 0, 'EVRVAM', 'a.rueda'],
  ['2027-01-29', 0, 'EVRVAM', 'a.rueda'],
  ['2027-01-29', 1, 'EVRVAM', 'a.rueda'],

  // ════ 2º cuatrimestre · Especialidad IoT ════
  // ── Semana 15-feb ──
  ['2027-02-15', 0, 'DSEDIOT', 'j.a.holgado'],
  ['2027-02-15', 1, 'IEI', 'j.l.garrido'],
  ['2027-02-16', 0, 'RTIWS', 'm.edo'],
  ['2027-02-16', 1, 'RTIWS', 'm.edo'],
  ['2027-02-17', 0, 'DSEDIOT', 'j.a.holgado'],
  ['2027-02-17', 1, 'IEI', 'm.edo'],
  ['2027-02-18', 0, 'RTIWS', 'm.edo'],
  ['2027-02-18', 1, 'RTIWS', 'm.edo'],
  // ── Semana 22-feb ──
  ['2027-02-22', 0, 'RTIWS', 'm.edo'],
  ['2027-02-22', 1, 'RTIWS', 'm.edo'],
  ['2027-02-23', 0, 'IEI', 'j.l.garrido'],
  ['2027-02-23', 1, 'APAADS', 'm.capel'],
  ['2027-02-24', 0, 'IEI', 'm.edo'],
  ['2027-02-24', 1, 'IEI', 'm.edo'],
  ['2027-02-25', 0, 'APAADS', 'm.capel'],
  // ── Semana 1-mar ──
  ['2027-03-02', 0, 'DSEDIOT', 'j.a.holgado'],
  ['2027-03-02', 1, 'IEI', 'j.l.garrido'],
  ['2027-03-03', 0, 'APAADS', 'm.capel'],
  ['2027-03-03', 1, 'DSEDIOT', 'j.a.holgado'],
  ['2027-03-04', 0, 'APAADS', 'm.capel'],
  // ── Semana 8-mar ──
  ['2027-03-08', 0, 'APAADS', 'm.capel'],
  ['2027-03-09', 0, 'DSEDIOT', 'j.a.holgado'],
  ['2027-03-10', 0, 'APAADS', 'm.capel'],
  ['2027-03-11', 0, 'APAADS', 'm.capel'],
  // ── Semana 15-mar ──
  ['2027-03-15', 0, 'APAADS', 'm.capel'],
  ['2027-03-16', 0, 'DSEDIOT', 'j.a.holgado'],
  ['2027-03-17', 0, 'SA', 'f.araque'],
  ['2027-03-17', 1, 'SA', 'f.araque'],
  ['2027-03-18', 0, 'APAADS', 'm.capel'],
  ['2027-03-18', 1, 'DSEDIOT', 'jm.gutierrez'],
  // ── Semana 29-mar ──
  ['2027-03-30', 0, 'TDGDI', 'm.resinas'],
  ['2027-03-30', 1, 'TDGDI', 'm.resinas'],
  ['2027-03-31', 0, 'TDGDI', 'm.resinas'],
  ['2027-04-01', 0, 'RTIWS', 's.de'],
  ['2027-04-01', 1, 'RTIWS', 's.de'],
  ['2027-04-02', 0, 'RTIWS', 's.de'],
  // ── Semana 5-abr ──
  ['2027-04-05', 1, 'DSEDIOT', 'jm.gutierrez'],
  ['2027-04-06', 1, 'DSEDIOT', 'jm.gutierrez'],
  ['2027-04-07', 0, 'SA', 'f.araque'],
  ['2027-04-07', 1, 'SA', 'f.araque'],
  // ── Semana 12-abr ──
  ['2027-04-12', 0, 'TDGDI', 'm.noguera'],
  ['2027-04-12', 1, 'TDGDI', 'm.noguera'],
  ['2027-04-13', 0, 'TDGDI', 'm.noguera'],
  ['2027-04-13', 1, 'TDGDI', 'c.rodriguez'],
  ['2027-04-14', 0, 'SA', 'f.araque'],
  ['2027-04-14', 1, 'SA', 'f.araque'],
  ['2027-04-15', 0, 'IEI', 'l.iribarne'],
  ['2027-04-16', 0, 'IEI', 'l.iribarne'],
  ['2027-04-16', 1, 'IEI', 'l.iribarne'],
  // ── Semana 19-abr ──
  ['2027-04-20', 0, 'TDGDI', 'c.rodriguez'],
  ['2027-04-20', 1, 'TDGDI', 'c.rodriguez'],
  ['2027-04-21', 0, 'SA', 'f.araque'],
  // ── Semana 26-abr ──
  ['2027-04-28', 0, 'SA', 'f.araque'],
  ['2027-04-28', 1, 'SA', 'f.araque'],
]

const holidays = [
  '2026-10-12',
  '2026-11-02',
  '2026-12-07',
  '2026-12-08',
  '2026-12-23',
  '2026-12-24',
  '2026-12-25',
  '2027-01-04',
  '2027-01-05',
  '2027-01-06',
  '2027-01-07',
  '2027-03-01',
  '2027-03-22',
  '2027-03-23',
  '2027-03-24',
  '2027-03-25',
  '2027-03-26',
  '2027-03-29',
]

type E = [date: string, slot: 0 | 1 | 'all', title: string, code?: string]

const events: E[] = [
  ['2026-10-05', 0, 'Inauguración'],
  ['2026-10-23', 0, 'Conferencia · jm.alonso'],
  ['2026-11-12', 0, 'Presentación de grupos'],
  ['2026-11-13', 0, 'Conferencia · a.vizcaino'],
  ['2026-11-23', 'all', 'Taller · I. Vidal'],
  ['2026-11-24', 'all', 'Jornada · L. Hilgendorf, N. Wagner, S. Ultes'],
  ['2026-11-25', 'all', 'Jornada · L. Hilgendorf, N. Wagner, S. Ultes'],
  ['2026-12-11', 0, 'Conferencia'],
  ...(['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12'].map(
    (d) => [d, 'all', 'Metodología de la Investigación e Innovación', 'MII'] as E,
  )),
]

/**
 * Revisión del horario. Al cambiar el horario oficial se sube este número y se indica
 * hasta qué fecha afecta: la app reemplaza esas sesiones una sola vez (respetando las editadas a mano).
 */
export const SCHEDULE_REV = 2
export const SCHEDULE_REV_RANGE = { from: '2026-10-01', to: '2027-02-14' }

export function buildSeedSessions(): Session[] {
  const out: Session[] = []
  for (const [date, slot, code, teacher, note] of classes) {
    out.push({
      id: `c-${date}-${slot}-${code.toLowerCase()}`,
      date,
      slot,
      kind: 'class',
      subjectId: code.toLowerCase(),
      teacher,
      ...(note ? { note } : {}),
    })
  }
  for (const date of holidays) {
    out.push({ id: `h-${date}`, date, slot: 'all', kind: 'holiday', title: 'Festivo' })
  }
  for (const [date, slot, title, code] of events) {
    out.push({
      id: `e-${date}-${slot}`,
      date,
      slot,
      kind: 'event',
      title,
      subjectId: code ? code.toLowerCase() : null,
    })
  }
  return out
}

/** Hitos del TFM: el horario solo indica la semana, se pone el viernes como fecha orientativa. */
export function buildSeedTasks(now: number): Task[] {
  const base = {
    subjectId: 'tfm',
    done: false,
    focusMinutes: 0,
    approxDate: true,
    createdAt: now,
  }
  return [
    {
      ...base,
      id: 't-tfm-registro',
      title: 'Registro del TFM (fecha límite)',
      dueDate: '2026-12-11',
      notes: 'El horario indica la semana del 7-dic como fecha límite de registro (se abrió la semana del 5-oct). Confirmar día exacto.',
    },
    {
      ...base,
      id: 't-tfm-entrega',
      title: 'Presentación del TFM: entrega',
      dueDate: '2027-02-05',
      notes: 'Semana del 1-feb según el horario. Confirmar día exacto.',
    },
    {
      ...base,
      id: 't-tfm-defensa',
      title: 'Presentación del TFM: defensa',
      dueDate: '2027-02-12',
      notes: 'Semana del 8-feb según el horario. Confirmar día exacto.',
    },
  ]
}
