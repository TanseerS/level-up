import type { HeroGrowth } from './engine'
import type { Settings } from './settings'

export const MEASUREMENT_TYPES = ['WEIGHT', 'BODY_FAT', 'BENCH', 'SQUAT', 'DEADLIFT'] as const
export type MeasurementType = (typeof MEASUREMENT_TYPES)[number]

type MeasurementInfo = {
  label: string
  unit: string
  icon: string
  /** Which direction counts as progress. */
  better: 'lower' | 'higher'
  kind: 'body' | 'lift'
  min: number
  max: number
}

export const MEASUREMENT_INFO: Record<MeasurementType, MeasurementInfo> = {
  WEIGHT: { label: 'Body weight', unit: 'kg', icon: '⚖️', better: 'lower', kind: 'body', min: 20, max: 400 },
  BODY_FAT: { label: 'Body fat', unit: '%', icon: '📉', better: 'lower', kind: 'body', min: 2, max: 70 },
  BENCH: { label: 'Bench press', unit: 'kg', icon: '🏋️', better: 'higher', kind: 'lift', min: 1, max: 600 },
  SQUAT: { label: 'Squat', unit: 'kg', icon: '🦵', better: 'higher', kind: 'lift', min: 1, max: 600 },
  DEADLIFT: { label: 'Deadlift', unit: 'kg', icon: '💀', better: 'higher', kind: 'lift', min: 1, max: 600 },
}

export type Measurement = {
  id: string
  type: MeasurementType
  value: number
  /** YYYY-MM-DD */
  date: string
  createdAt: string
}

export type MeasurementInput = { type: MeasurementType; value: number; date: string }

export function isMeasurementType(v: unknown): v is MeasurementType {
  return typeof v === 'string' && (MEASUREMENT_TYPES as readonly string[]).includes(v)
}

export function validateMeasurementInput(
  raw: Record<string, unknown>,
  now: Date = new Date(),
): { ok: true; value: MeasurementInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const type = raw.type
  if (!isMeasurementType(type)) errors.type = 'Pick what you measured.'
  const value = typeof raw.value === 'number' ? raw.value : Number(raw.value)
  if (isMeasurementType(type)) {
    const info = MEASUREMENT_INFO[type]
    if (!Number.isFinite(value) || value < info.min || value > info.max)
      errors.value = `Enter a value between ${info.min} and ${info.max} ${info.unit}.`
  }
  const date = typeof raw.date === 'string' ? raw.date : ''
  const tomorrow = new Date(now.getTime() + 86400000).toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) errors.date = 'Use a valid date.'
  else if (date > tomorrow) errors.date = "Can't log measurements from the future."
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, value: { type: type as MeasurementType, value: Math.round(value * 10) / 10, date } }
}

function byDate(a: Measurement, b: Measurement) {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
}

/** Measurements of one type, oldest first. */
export function series(ms: readonly Measurement[], type: MeasurementType): Measurement[] {
  return ms.filter((m) => m.type === type).sort(byDate)
}

export function latest(ms: readonly Measurement[], type: MeasurementType): Measurement | null {
  const s = series(ms, type)
  return s.length ? s[s.length - 1] : null
}

/** Best value so far (lowest for body metrics, highest for lifts). */
export function best(ms: readonly Measurement[], type: MeasurementType): number | null {
  const s = series(ms, type)
  if (!s.length) return null
  const values = s.map((m) => m.value)
  return MEASUREMENT_INFO[type].better === 'higher' ? Math.max(...values) : Math.min(...values)
}

/** True if `m` beats every earlier measurement of a lift. */
export function isPersonalRecord(ms: readonly Measurement[], m: Measurement): boolean {
  if (MEASUREMENT_INFO[m.type].kind !== 'lift') return false
  const earlier = ms.filter((x) => x.type === m.type && x.id !== m.id && (x.date < m.date || (x.date === m.date && x.createdAt < m.createdAt)))
  return earlier.length > 0 && earlier.every((x) => x.value < m.value)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Body growth from real numbers (null when there isn't enough data: at least two entries).
 * lean: progress from the first weigh-in toward the target (or a 10% loss / 10-point fat drop by default).
 * muscle: average lift improvement since the first entry; +50% counts as fully grown.
 */
export function measuredGrowth(
  ms: readonly Measurement[],
  targets: Pick<Settings, 'targetWeightKg' | 'targetBodyFat'>,
): { lean: number | null; muscle: number | null } {
  const leanParts: number[] = []
  const weight = series(ms, 'WEIGHT')
  if (weight.length >= 2) {
    const first = weight[0].value
    const now = weight[weight.length - 1].value
    const goal = targets.targetWeightKg != null && targets.targetWeightKg < first ? targets.targetWeightKg : first * 0.9
    leanParts.push(clamp01((first - now) / (first - goal)))
  }
  const fat = series(ms, 'BODY_FAT')
  if (fat.length >= 2) {
    const first = fat[0].value
    const now = fat[fat.length - 1].value
    const goal = targets.targetBodyFat != null && targets.targetBodyFat < first ? targets.targetBodyFat : Math.max(5, first - 10)
    leanParts.push(clamp01((first - now) / (first - goal)))
  }

  const muscleParts: number[] = []
  for (const type of ['BENCH', 'SQUAT', 'DEADLIFT'] as const) {
    const s = series(ms, type)
    if (s.length < 2) continue
    const first = s[0].value
    const top = Math.max(...s.map((m) => m.value))
    muscleParts.push(clamp01((top - first) / first / 0.5))
  }

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  return { lean: avg(leanParts), muscle: avg(muscleParts) }
}

/** Blend stat-driven growth with measured growth (real numbers weigh 60%). */
export function combineGrowth(stat: HeroGrowth, measured: { lean: number | null; muscle: number | null }): HeroGrowth {
  return {
    posture: stat.posture,
    lean: measured.lean == null ? stat.lean : 0.4 * stat.lean + 0.6 * measured.lean,
    muscle: measured.muscle == null ? stat.muscle : 0.4 * stat.muscle + 0.6 * measured.muscle,
  }
}
