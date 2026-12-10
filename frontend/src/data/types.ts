import type { Category, Size, StatXp, Visibility } from '@shared/game/engine'
import type { AchievementInput } from '@shared/game/validation'

export type { AchievementInput }

export type Achievement = {
  id: string
  title: string
  description: string | null
  category: Category
  size: Size
  date: string
  proofUrl: string | null
  visibility: Visibility
  xp: number
  statXp: StatXp
  createdAt: string
  /** True when a secret achievement was redacted for public viewers. */
  redacted?: boolean
}

export type BackendMode = 'local' | 'cloud'

/** Storage for achievements. Local = this browser only; cloud = Amplify (AppSync + Lambda + DynamoDB). */
export interface GameBackend {
  mode: BackendMode
  list(asOwner: boolean): Promise<Achievement[]>
  log(input: AchievementInput): Promise<Achievement>
  setVisibility(id: string, visibility: Achievement['visibility']): Promise<void>
  remove(id: string): Promise<void>
}

export function sortNewestFirst(list: Achievement[]): Achievement[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}
