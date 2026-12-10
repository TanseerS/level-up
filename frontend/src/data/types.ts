import type { Visibility } from '@shared/game/engine'
import type { Measurement, MeasurementInput } from '@shared/game/measurements'
import type { Quest, QuestInput } from '@shared/game/quests'
import type { Settings } from '@shared/game/settings'
import type { Achievement, GameData } from '@shared/game/types'
import type { AchievementInput } from '@shared/game/validation'

export type { Achievement, AchievementInput, GameData, Measurement, MeasurementInput, Quest, QuestInput, Settings }

export type BackendMode = 'local' | 'cloud'

/** Storage for the game. Local = this browser only; cloud = Amplify (AppSync + Lambda + DynamoDB). */
export interface GameBackend {
  mode: BackendMode
  /** Full data for the owner, the redacted public profile for visitors. */
  load(asOwner: boolean): Promise<GameData>
  log(input: AchievementInput): Promise<Achievement>
  setVisibility(id: string, visibility: Visibility): Promise<void>
  remove(id: string): Promise<void>
  addMeasurement(input: MeasurementInput): Promise<Measurement>
  removeMeasurement(id: string): Promise<void>
  createQuest(input: QuestInput): Promise<Quest>
  updateQuest(id: string, patch: Partial<Pick<Quest, 'progress' | 'status'>>): Promise<void>
  removeQuest(id: string): Promise<void>
  /** Marks the quest completed and grants its reward as an achievement (XP computed server-side in the cloud). */
  completeQuest(id: string): Promise<{ achievement: Achievement; quest: Quest }>
  saveSettings(settings: Settings): Promise<Settings>
}

/** Today's date in the viewer's time zone, YYYY-MM-DD. */
export function localToday(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
