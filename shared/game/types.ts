import type { EarnedBadge } from './badges'
import type { Category, Size, StatXp, Visibility } from './engine'
import type { Measurement } from './measurements'
import type { Quest } from './quests'
import type { Settings } from './settings'

export type Achievement = {
  id: string
  title: string
  description: string | null
  category: Category
  size: Size
  /** Calendar date, YYYY-MM-DD. */
  date: string
  proofUrl: string | null
  visibility: Visibility
  xp: number
  statXp: StatXp
  createdAt: string
  /** Set when this achievement is the reward for completing a quest. */
  questId?: string | null
  /** True when a secret achievement was redacted for public viewers. */
  redacted?: boolean
}

/** Values the server derives from private data so visitors see the right hero without the raw numbers. */
export type DerivedView = {
  measuredGrowth: { lean: number | null; muscle: number | null }
  /** Badges earned from the full history, including private measurements. */
  badges: EarnedBadge[]
  /** 0–1 progress per quest id (measurement-tracked quests can't be computed without the numbers). */
  questProgress: Record<string, number>
}

/** Everything the app needs to render the hero. */
export type GameData = {
  achievements: Achievement[]
  quests: Quest[]
  measurements: Measurement[]
  settings: Settings
  /** Present for public viewers (computed server-side from the full data). */
  derived?: DerivedView
}

export function sortNewestFirst<T extends { date: string; createdAt: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function sortOldestFirst<T extends { date: string; createdAt: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
}
