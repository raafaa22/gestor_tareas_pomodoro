import type { Subject } from './types'

export interface GroupSummary {
  name: string
  label?: string
  mustPass: boolean
  weight: number
  earned: number
  gradedWeight: number
  /** null = aún no se sabe */
  passed: boolean | null
}

export interface GradeSummary {
  totalWeight: number
  gradedWeight: number
  /** Puntos conseguidos sobre 100. */
  earned: number
  /** Media sobre 10 de lo ya evaluado. */
  currentAvg: number | null
  /** Nota máxima alcanzable sobre 10. */
  maxPossible: number
  /** Nota media necesaria (sobre 10) en lo pendiente para llegar a 5. null si ya está o no hay pendiente. */
  neededForPass: number | null
  groups: GroupSummary[]
  missingRequired: string[]
}

const r1 = (n: number) => Math.round(n * 100) / 100

export function summarize(subject: Subject): GradeSummary {
  const cs = subject.criteria
  const totalWeight = cs.reduce((a, c) => a + (c.weight || 0), 0)
  const scale = totalWeight > 0 ? 100 / totalWeight : 1
  const graded = cs.filter((c) => c.grade != null)
  const gradedWeight = graded.reduce((a, c) => a + c.weight, 0)
  const earnedRaw = graded.reduce((a, c) => a + (c.weight * (c.grade as number)) / 10, 0)
  const earned = earnedRaw * scale
  const pendingWeight = (totalWeight - gradedWeight) * scale

  const groups: GroupSummary[] = (subject.criteriaGroups ?? []).map((g) => {
    const gc = cs.filter((c) => c.group === g.name)
    const weight = gc.reduce((a, c) => a + c.weight, 0)
    const gg = gc.filter((c) => c.grade != null)
    const gradedW = gg.reduce((a, c) => a + c.weight, 0)
    const e = gg.reduce((a, c) => a + (c.weight * (c.grade as number)) / 10, 0)
    let passed: boolean | null = null
    if (e >= weight / 2) passed = true
    else if (e + (weight - gradedW) < weight / 2) passed = false
    return { name: g.name, label: g.label, mustPass: g.mustPass, weight, earned: r1(e), gradedWeight: gradedW, passed }
  })

  const missingRequired = cs.filter((c) => c.required && (c.grade == null || c.grade < 5)).map((c) => c.name)

  let neededForPass: number | null = null
  if (earned < 50 && pendingWeight > 0) neededForPass = r1(((50 - earned) / pendingWeight) * 10)

  return {
    totalWeight,
    gradedWeight,
    earned: r1(earned),
    currentAvg: gradedWeight > 0 ? r1((earnedRaw / gradedWeight) * 10) : null,
    maxPossible: r1((earned + pendingWeight) / 10),
    neededForPass,
    groups,
    missingRequired,
  }
}
