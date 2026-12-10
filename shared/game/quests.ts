import { isCategory, isSize, isVisibility, scoreAchievement, type Category, type Size, type StatXp, type Visibility } from './engine'
import { isMeasurementType, MEASUREMENT_INFO, series, type Measurement, type MeasurementType } from './measurements'

export const QUEST_STATUSES = ['ACTIVE', 'COMPLETED', 'ABANDONED'] as const
export type QuestStatus = (typeof QUEST_STATUSES)[number]

/** XP multiplier for finishing a quest on or before its deadline. */
export const ON_TIME_BONUS = 1.5

export type Quest = {
  id: string
  title: string
  description: string | null
  category: Category
  size: Size
  /** Deadline, YYYY-MM-DD. */
  targetDate: string
  status: QuestStatus
  visibility: Visibility
  /** Measurement-tracked quests fill their progress bar automatically. */
  measurementType: MeasurementType | null
  startValue: number | null
  targetValue: number | null
  /** Manual progress 0–100 for quests without a measurement. */
  progress: number
  createdAt: string
  completedAt: string | null
  redacted?: boolean
}

export type QuestInput = {
  title: string
  description: string | null
  category: Category
  size: Size
  targetDate: string
  visibility: Visibility
  measurementType: MeasurementType | null
  startValue: number | null
  targetValue: number | null
}

export function validateQuestInput(
  raw: Record<string, unknown>,
  now: Date = new Date(),
): { ok: true; value: QuestInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (!title) errors.title = 'Name your quest.'
  else if (title.length > 120) errors.title = 'Keep it under 120 characters.'
  const description = typeof raw.description === 'string' ? raw.description.trim() : ''
  if (description.length > 1000) errors.description = 'Keep it under 1000 characters.'
  if (!isCategory(raw.category)) errors.category = 'Pick a category.'
  if (!isSize(raw.size)) errors.size = 'Pick a size.'
  const visibility = raw.visibility ?? 'PUBLIC'
  if (!isVisibility(visibility)) errors.visibility = 'Pick public or secret.'
  const targetDate = typeof raw.targetDate === 'string' ? raw.targetDate : ''
  const today = now.toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || Number.isNaN(Date.parse(targetDate))) errors.targetDate = 'Pick a deadline.'
  else if (targetDate < today) errors.targetDate = 'The deadline should be in the future.'

  let measurementType: MeasurementType | null = null
  let startValue: number | null = null
  let targetValue: number | null = null
  if (raw.measurementType != null && raw.measurementType !== '') {
    if (!isMeasurementType(raw.measurementType)) errors.measurementType = 'Unknown measurement.'
    else {
      measurementType = raw.measurementType
      const info = MEASUREMENT_INFO[measurementType]
      const parse = (v: unknown) => (v === null || v === undefined || v === '' ? NaN : Number(v))
      startValue = parse(raw.startValue)
      targetValue = parse(raw.targetValue)
      const inRange = (v: number) => Number.isFinite(v) && v >= info.min && v <= info.max
      if (!inRange(startValue)) errors.startValue = `Enter your current ${info.label.toLowerCase()}.`
      if (!inRange(targetValue)) errors.targetValue = `Enter a target between ${info.min} and ${info.max} ${info.unit}.`
      if (inRange(startValue) && inRange(targetValue)) {
        const wrongWay = info.better === 'lower' ? targetValue >= startValue : targetValue <= startValue
        if (wrongWay) errors.targetValue = info.better === 'lower' ? 'Target should be lower than now.' : 'Target should be higher than now.'
      }
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors }
  return {
    ok: true,
    value: {
      title,
      description: description || null,
      category: raw.category as Category,
      size: raw.size as Size,
      targetDate,
      visibility: visibility as Visibility,
      measurementType,
      startValue,
      targetValue,
    },
  }
}

/** 0–1 progress. Measurement quests use the latest measurement since the quest started. */
export function questProgress(q: Quest, ms: readonly Measurement[]): number {
  if (q.status === 'COMPLETED') return 1
  if (q.measurementType && q.startValue != null && q.targetValue != null) {
    const since = series(ms, q.measurementType).filter((m) => m.createdAt >= q.createdAt || m.date >= q.createdAt.slice(0, 10))
    if (!since.length) return 0
    const now = since[since.length - 1].value
    const span = q.targetValue - q.startValue
    return Math.min(1, Math.max(0, (now - q.startValue) / span))
  }
  return Math.min(1, Math.max(0, q.progress / 100))
}

export function isOverdue(q: Quest, today: string): boolean {
  return q.status === 'ACTIVE' && q.targetDate < today
}

/** XP reward for completing a quest on `completedOn` (YYYY-MM-DD). */
export function questReward(q: Pick<Quest, 'category' | 'size' | 'targetDate'>, completedOn: string): { xp: number; statXp: StatXp; onTime: boolean } {
  const onTime = completedOn <= q.targetDate
  return { ...scoreAchievement(q.category, q.size, onTime ? ON_TIME_BONUS : 1), onTime }
}
