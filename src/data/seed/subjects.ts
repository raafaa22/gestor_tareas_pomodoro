import type { Criterion, Subject } from '@/lib/types'

// Criterios transcritos en docs/criterios-evaluacion.md (modalidad virtual).

const c = (id: string, name: string, weight: number, extra: Partial<Criterion> = {}): Criterion => ({
  id,
  name,
  weight,
  grade: null,
  ...extra,
})

type SeedSubject = Omit<Subject, 'criteria' | 'order'> & { criteria?: Criterion[] }

const list: SeedSubject[] = [
  // ── 1er cuatrimestre ───────────────────────────────────────────────
  {
    id: 'mii',
    code: 'MII',
    name: 'Metodología de la Investigación e Innovación',
    color: '#6366f1',
    semester: 1,
    criteriaGroups: [
      { name: 'MI', label: 'Metodología de la Investigación', mustPass: true },
      { name: 'I', label: 'Innovación', mustPass: true },
    ],
    criteria: [
      c('mi-tareas', 'Tareas propuestas', 20, { group: 'MI', detail: 'Realización y entrega de tareas propuestas' }),
      c('mi-doc', 'Trabajo final: documento TFM en LaTeX', 15, { group: 'MI', required: true }),
      c('mi-pres', 'Trabajo final: presentación LaTeX + Beamer', 15, { group: 'MI', required: true }),
      c('i-pendiente', 'Innovación (desglose pendiente)', 50, { group: 'I' }),
    ],
    evalNotes: 'Es necesario aprobar ambas partes (MI e I). Una vez aprobadas, se suman las calificaciones.',
  },
  {
    id: 'ds',
    code: 'DS',
    name: 'Desarrollo del Software',
    color: '#2563eb',
    semester: 1,
    criteria: [
      c('ds-asis', 'Asistencia y participación activa', 10, { detail: 'Participación en foros, tutorías o clases (asistencia síncrona)' }),
      c('ds-pres', 'Presentación pública de trabajos o ejercicios', 10, { detail: 'Ejercicios presentados en un vídeo grabado por el estudiante' }),
      c('ds-curso', 'Actividades durante el desarrollo del curso', 60, { detail: 'Ejercicios de prácticas/problemas y cuestionarios' }),
      c('ds-final', 'Actividades al finalizar el curso', 20, { detail: 'Trabajos entregados y su documentación' }),
    ],
    evalNotes:
      'Modalidad virtual. Para pasar a evaluación presencial (o viceversa), indicarlo por email a jholgado@ugr.es y jgarrido@ugr.es.',
  },
  { id: 'is', code: 'IS', name: 'Ingeniería de Servicios', color: '#0891b2', semester: 1 },
  {
    id: 'figv',
    code: 'FIGV',
    name: 'Fundamentos de Informática Gráfica y Visualización',
    color: '#f59e0b',
    semester: 1,
    criteria: [
      c('figv-curso', 'Actividades durante el curso', 50),
      c('figv-final', 'Actividades después de finalizar el curso', 20),
      c('figv-pres', 'Presentación pública de trabajos', 10),
      c('figv-cuest', 'Cuestionarios on line', 10),
      c('figv-foros', 'Participación activa en foros', 10, { detail: 'Foros de debate o de recogida de información' }),
    ],
    evalNotes: 'Modalidad virtual. Las actividades se entregan a través de PRADO.',
  },
  { id: 'evrvam', code: 'EVRVAM', name: 'Entornos virtuales: realidad virtual, aumentada y mixta', color: '#ec4899', semester: 1 },
  {
    id: 'dsss',
    code: 'DSSS',
    name: 'Diseño de Sistemas Software Seguros',
    color: '#10b981',
    semester: 1,
    // Sin porcentajes publicados todavía: solo la estructura, en notas.
    evalNotes: [
      'Cada profesor evalúa su bloque por separado (pesos pendientes de confirmar):',
      '• M. J. Hornos (teoría inicial): pequeñas pruebas teóricas + resúmenes de sustitución de asistencia.',
      '• C. Rodríguez (práctica): entregables y trabajos prácticos.',
      '• F. Benítez (bloque final, enero).',
      '',
      'Modalidad virtual:',
      '• Asistencia: ver la grabación en PRADO y subir un resumen de la sesión (máx. 3 páginas). La tarea se abre el día de la clase a las 21:00 y cierra el martes siguiente a las 23:59.',
      '• Participación: foro de PRADO (preguntas interesantes y respuestas a compañeros).',
    ].join('\n'),
  },
  {
    id: 'iiot',
    code: 'IIOT',
    name: 'Ingeniería del Internet de las Cosas',
    color: '#0ea5e9',
    semester: 1,
    criteria: [
      c('iiot-asis', 'Asistencia y participación activa', 20, { detail: 'Participación en foro, tutoría o clase (síncrono)' }),
      c('iiot-curso', 'Actividades durante el curso', 60, { detail: 'Proyectos IoT' }),
      c('iiot-final', 'Actividades al finalizar el curso', 20, { detail: 'Examen' }),
    ],
    evalNotes:
      'Modalidad virtual. Para pasar a evaluación presencial (o viceversa), indicarlo por email a jholgado@ugr.es y pablo.pico@ugr.es. Material y entregas en PRADO.',
  },
  {
    id: 'gpgpu',
    code: 'GPGPU',
    name: 'Computación de propósito general en GPU',
    color: '#8b5cf6',
    semester: 1,
    criteria: [
      c('gpgpu-ejer', 'Ejercicios cortos en PRADO', 40, { detail: 'Tests, preguntas cortas y ejercicios prácticos' }),
      c('gpgpu-part', 'Participación', 15, { detail: 'Presencial, online o foro (modalidad online)' }),
      c('gpgpu-prac', 'Prácticas de programación GPU', 45, {
        detail: 'P1: algoritmos paralelos en CUDA C (J. M. Mantas) · P2: simulación científica con PyCUDA (M. L. Sætra)',
      }),
    ],
    evalNotes:
      'Las entregas de J. M. Mantas (documentación, software, ejercicios) requieren una defensa breve y obligatoria por Google Meet (5–10 min) en fecha fijada de antemano. Entregas por PRADO. Clases: Mantas 1, 9 y 15 dic; Sætra 21 y 22 ene. Cluster GPU: hgpu.ugr.es.',
  },

  // ── 2º cuatrimestre · Especialidad IoT ─────────────────────────────
  { id: 'iei', code: 'IEI', name: 'Ingeniería de Entornos Inteligentes', color: '#14b8a6', semester: 2 },
  {
    id: 'dsediot',
    code: 'DSEDIOT',
    name: 'Desarrollo de software para sistemas empotrados y dispositivos IoT',
    color: '#3b82f6',
    semester: 2,
  },
  { id: 'rtiws', code: 'RTIWS', name: 'Representación y Tratamiento de la Información y Web Semántica', color: '#a855f7', semester: 2 },
  {
    id: 'apaads',
    code: 'APAADS',
    name: 'Análisis predictivo y aprendizaje automático en el desarrollo de software',
    color: '#f97316',
    semester: 2,
  },
  { id: 'tdgdi', code: 'TDGDI', name: 'Transformación digital y gemelos digitales para la industria 4.0', color: '#65a30d', semester: 2 },
  { id: 'sa', code: 'SA', name: 'Sistemas de Almacenamiento', color: '#e11d48', semester: 2 },

  // ── Otros ──────────────────────────────────────────────────────────
  { id: 'tfm', code: 'TFM', name: 'Trabajo Fin de Máster', color: '#475569', semester: 0 },
]

/** Sube al añadir criterios nuevos: se aplican una vez a las asignaturas que aún no los tengan. */
export const SUBJECTS_REV = 2

export const seedSubjects: Subject[] = list.map((s, i) => ({ ...s, criteria: s.criteria ?? [], order: i }))
