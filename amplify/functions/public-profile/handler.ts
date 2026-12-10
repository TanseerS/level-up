import { toPublicProfile } from '../../../shared/game/publicProfile'
import type { Schema } from '../../data/resource'
import { scanAll, table, toAchievement, toMeasurement, toQuest, toSettings } from '../shared/tables'

/** Public, read-only view of the hero: secrets and (optionally) measurements are redacted. */
export const handler: Schema['publicProfile']['functionHandler'] = async () => {
  const [achievements, quests, measurements, settings] = await Promise.all([
    scanAll(table('ACHIEVEMENT_TABLE')),
    scanAll(table('QUEST_TABLE')),
    scanAll(table('MEASUREMENT_TABLE')),
    scanAll(table('SETTINGS_TABLE')),
  ])
  const profile = toPublicProfile({
    achievements: achievements.map(toAchievement),
    quests: quests.map(toQuest),
    measurements: measurements.map(toMeasurement),
    settings: toSettings(settings),
  })
  return JSON.stringify(profile)
}
