export type Settings = {
  /** Id of the hero model (see the frontend model registry). */
  heroModel: string
  /** Stats you haven't trained for 30 days look "rusty". */
  fatigueEnabled: boolean
  /** Show weight, body fat and lift numbers to visitors (body growth is always visible). */
  publicMeasurements: boolean
  targetWeightKg: number | null
  targetBodyFat: number | null
}

export const DEFAULT_SETTINGS: Settings = {
  heroModel: 'seed',
  fatigueEnabled: false,
  publicMeasurements: false,
  targetWeightKg: null,
  targetBodyFat: null,
}

function num(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null
}

/** Merge untrusted partial settings onto defaults, dropping invalid values. */
export function normalizeSettings(raw: Partial<Record<keyof Settings, unknown>> | null | undefined): Settings {
  const r = raw ?? {}
  return {
    heroModel: typeof r.heroModel === 'string' && /^[a-z0-9-]{1,40}$/.test(r.heroModel) ? r.heroModel : DEFAULT_SETTINGS.heroModel,
    fatigueEnabled: typeof r.fatigueEnabled === 'boolean' ? r.fatigueEnabled : DEFAULT_SETTINGS.fatigueEnabled,
    publicMeasurements: typeof r.publicMeasurements === 'boolean' ? r.publicMeasurements : DEFAULT_SETTINGS.publicMeasurements,
    targetWeightKg: num(r.targetWeightKg, 20, 400),
    targetBodyFat: num(r.targetBodyFat, 2, 70),
  }
}
